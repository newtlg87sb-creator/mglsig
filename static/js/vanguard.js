(() => {
  "use strict";

  const chartFrame = document.querySelector(".chart-frame");
  if (!chartFrame) return;

  const marketInput = document.getElementById("market");
  const symbolInput = document.getElementById("symbol");
  const intervalInput = document.getElementById("interval");
  if (!marketInput || !symbolInput || !intervalInput) return;

  const overlay = document.createElement("canvas");
  overlay.className = "vanguard-position-canvas";
  overlay.setAttribute("aria-hidden", "true");
  chartFrame.appendChild(overlay);

  const context = overlay.getContext("2d");
  if (!context) return;

  let chartLayout = null;
  let positions = [];
  let requestId = 0;
  let timer = null;
  let lastRequestKey = "";

  const style = document.createElement("style");
  style.textContent = `
    .vanguard-position-canvas {
      position:absolute;
      z-index:3;
      inset:0;
      width:100%;
      height:100%;
      pointer-events:none;
    }
  `;
  document.head.appendChild(style);

  function resize() {
    const rect = overlay.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    overlay.width = Math.max(1, Math.round(rect.width * ratio));
    overlay.height = Math.max(1, Math.round(rect.height * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }

  function indexToX(layout, globalIndex) {
    return layout.plotLeft +
      (globalIndex - layout.start + 0.5) * layout.barWidth;
  }

  function priceToY(layout, price) {
    return layout.plotTop +
      ((layout.maxPrice - price) / (layout.maxPrice - layout.minPrice)) *
      layout.mainHeight;
  }

  function draw() {
    const rect = overlay.getBoundingClientRect();
    context.clearRect(0, 0, rect.width, rect.height);
    if (!chartLayout || !positions.length) return;

    const layout = chartLayout;
    context.save();
    context.font = "9px ui-monospace, Consolas, monospace";
    context.textBaseline = "middle";

    for (const position of positions) {
      const entryIndex = Number(position.entryIndex);
      if (!Number.isFinite(entryIndex)) continue;
      if (entryIndex < layout.start || entryIndex >= layout.start + layout.candles.length) continue;

      const markerX = indexToX(layout, entryIndex);
      const entryY = priceToY(layout, Number(position.entry));
      const endIndex = Number.isFinite(position.endIndex)
        ? position.endIndex
        : layout.start + layout.candles.length - 1;
      const endX = endIndex >= layout.start && endIndex < layout.start + layout.candles.length
        ? indexToX(layout, endIndex)
        : layout.plotLeft + layout.plotWidth;

      context.fillStyle = "#38d996";
      context.beginPath();
      context.arc(markerX, entryY, 2.5, 0, Math.PI * 2);
      context.fill();

      context.strokeStyle = "rgba(56, 217, 150, 0.72)";
      context.lineWidth = 0.8;
      context.beginPath();
      context.moveTo(markerX, entryY);
      context.lineTo(endX, entryY);
      context.stroke();

      context.fillStyle = "#38d996";
      context.textAlign = "left";
      context.font = "8px ui-monospace, Consolas, monospace";
      context.fillText("ENTRY", markerX + 5, entryY - 6);

      if (!position.closed && Array.isArray(position.tpLevels)) {
        position.tpLevels.forEach((levelPrice, levelIndex) => {
          const levelY = priceToY(layout, Number(levelPrice));
          context.strokeStyle = levelIndex === position.tpLevels.length - 1
            ? "rgba(56, 217, 150, 0.95)"
            : "rgba(56, 217, 150, 0.58)";
          context.lineWidth = levelIndex === position.tpLevels.length - 1 ? 0.9 : 0.7;
          context.beginPath();
          context.moveTo(markerX, levelY);
          context.lineTo(endX, levelY);
          context.stroke();
          context.fillStyle = "#38d996";
          context.textAlign = "right";
          context.font = "9px ui-monospace, Consolas, monospace";
          context.fillText(
            `TP${levelIndex + 1} ${Number(levelPrice).toFixed(2)}`,
            endX - 3,
            levelY - 4,
          );
        });
      }

      if (position.closed) {
        const tpLevels = Array.isArray(position.tpLevels) ? position.tpLevels : [];
        const maxReached = tpLevels.length ? Math.max(...tpLevels.map(Number)) : null;
        if (Number.isFinite(maxReached)) {
          const maxY = priceToY(layout, maxReached);
          const greenTop = Math.min(entryY, maxY);
          context.fillStyle = "rgba(56, 217, 150, 0.035)";
          context.fillRect(markerX, greenTop, endX - markerX, Math.max(1, Math.abs(entryY - maxY)));
          context.strokeStyle = "rgba(56, 217, 150, 0.72)";
          context.lineWidth = 0.8;
          context.strokeRect(markerX, greenTop, endX - markerX, Math.max(1, Math.abs(entryY - maxY)));
        }
        context.fillStyle = "#ff6874";
        context.textAlign = "center";
        context.font = "800 8px ui-monospace, Consolas, monospace";
        context.fillText("CLOSED", markerX + (endX - markerX) / 2, entryY + 10);
      }

      if (Number.isFinite(position.stopLoss)) {
        const stopY = priceToY(layout, Number(position.stopLoss));
        const topY = Math.min(entryY, stopY);
        context.fillStyle = "rgba(255, 104, 116, 0.12)";
        context.fillRect(markerX, topY, endX - markerX, Math.max(1, Math.abs(entryY - stopY)));
        context.strokeStyle = "rgba(255, 104, 116, 0.90)";
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(markerX, stopY);
        context.lineTo(endX, stopY);
        context.stroke();
        context.fillStyle = "#ff6874";
        context.textAlign = "right";
        context.font = "9px ui-monospace, Consolas, monospace";
        context.fillText(
          `SL ${Number(position.stopLoss).toFixed(2)}`,
          endX - 3,
          stopY + 12,
        );
      }
    }

    context.restore();
  }

  async function loadPositions() {
    const key = `${marketInput.value}|${symbolInput.value.trim().toUpperCase()}|${intervalInput.value}`;
    if (key === lastRequestKey) return;
    lastRequestKey = key;
    const id = ++requestId;
    const accessToken = await window.getClerkSessionToken();
    if (!accessToken) return;

    const selectedMarket = marketInput.value === "gold" ? "futures" : marketInput.value;
    const params = new URLSearchParams({
      market: selectedMarket,
      symbol: symbolInput.value.trim().toUpperCase(),
      interval: intervalInput.value,
    });

    try {
      const response = await fetch(`/api/vanguard-signal?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      const payload = await response.json();
      if (id !== requestId) return;
      if (!response.ok) throw new Error(payload.error || "Vanguard signal unavailable");
      positions = Array.isArray(payload.positions) ? payload.positions : [];
      draw();
    } catch (error) {
      console.error("[VANGUARD SIGNAL]", error.message);
    }
  }

  window.addEventListener("paidSignalLayout", event => {
    chartLayout = event.detail;
    resize();
  });
  marketInput.addEventListener("change", () => {
    lastRequestKey = "";
    loadPositions();
  });
  symbolInput.addEventListener("change", () => {
    lastRequestKey = "";
    loadPositions();
  });
  intervalInput.addEventListener("change", () => {
    lastRequestKey = "";
    loadPositions();
  });
  window.addEventListener("resize", resize);

  timer = window.setInterval(loadPositions, 10000);
  window.addEventListener("beforeunload", () => window.clearInterval(timer));
  loadPositions();
})();
