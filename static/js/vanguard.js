(() => {
  "use strict";

  const canvas = document.getElementById("chart");
  const marketInput = document.getElementById("market");
  const symbolInput = document.getElementById("symbol");
  const intervalInput = document.getElementById("interval");
  const reloadButton = document.getElementById("reload");
  const statusElement = document.getElementById("status");
  if (!canvas || !marketInput || !symbolInput || !intervalInput) return;

  const context = canvas.getContext("2d");
  if (!context) return;

  let candles = [];
  let positions = [];
  let visibleCount = 100;
  let offset = 0;
  let timer = null;
  let requestId = 0;

  function setStatus(message) {
    if (statusElement) statusElement.textContent = message;
  }

  function calculateLayout() {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const left = 12;
    const right = 64;
    const top = 24;
    const bottom = 28;
    const start = Math.max(0, candles.length - visibleCount - offset);
    const end = Math.min(candles.length, start + visibleCount);
    const visible = candles.slice(start, end);
    if (!visible.length) return null;

    const width = rect.width - left - right;
    const height = rect.height - top - bottom;
    const maxPrice = Math.max(...visible.map(candle => Number(candle[2])));
    const minPrice = Math.min(...visible.map(candle => Number(candle[3])));
    const range = maxPrice - minPrice || 1;
    return { rect, left, right, top, bottom, width, height, start, end, visible, maxPrice, minPrice, range };
  }

  function priceToY(price, layout) {
    return layout.top + ((layout.maxPrice - price) / layout.range) * layout.height;
  }

  function draw() {
    const rect = canvas.getBoundingClientRect();
    context.clearRect(0, 0, rect.width, rect.height);
    const layout = calculateLayout();
    if (!layout) return;

    context.save();
    context.font = "9px ui-monospace, Consolas, monospace";
    context.textBaseline = "middle";

    const barWidth = layout.width / Math.max(1, layout.visible.length);
    layout.visible.forEach((candle, visibleIndex) => {
      const open = Number(candle[1]);
      const high = Number(candle[2]);
      const low = Number(candle[3]);
      const close = Number(candle[4]);
      const rising = close >= open;
      const x = layout.left + (visibleIndex + 0.5) * barWidth;
      const openY = priceToY(open, layout);
      const closeY = priceToY(close, layout);
      const highY = priceToY(high, layout);
      const lowY = priceToY(low, layout);

      context.strokeStyle = rising ? "#38d996" : "#ff6874";
      context.fillStyle = rising ? "#38d996" : "#ff6874";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x, highY);
      context.lineTo(x, lowY);
      context.stroke();
      const bodyWidth = Math.max(2, barWidth * 0.58);
      context.fillRect(
        x - bodyWidth / 2,
        Math.min(openY, closeY),
        bodyWidth,
        Math.max(1, Math.abs(closeY - openY))
      );
    });

    const indexToX = globalIndex => {
      const visibleIndex = globalIndex - layout.start;
      return layout.left + (visibleIndex + 0.5) * barWidth;
    };
    const endX = (position) => {
      const endIndex = Number.isFinite(position.endIndex)
        ? position.endIndex
        : layout.end - 1;
      if (endIndex < layout.start) return layout.left;
      if (endIndex >= layout.end) return layout.left + layout.width;
      return indexToX(endIndex);
    };

    for (const position of positions) {
      const entryIndex = Number(position.entryIndex);
      if (entryIndex < layout.start || entryIndex >= layout.end) continue;
      const markerX = indexToX(entryIndex);
      const entryY = priceToY(position.entry, layout);
      const rightX = endX(position);

      context.fillStyle = "#38d996";
      context.beginPath();
      context.arc(markerX, entryY, 2.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(56, 217, 150, 0.72)";
      context.lineWidth = 0.8;
      context.beginPath();
      context.moveTo(markerX, entryY);
      context.lineTo(rightX, entryY);
      context.stroke();
      context.fillStyle = "#38d996";
      context.textAlign = "left";
      context.font = "8px ui-monospace, Consolas, monospace";
      context.fillText("ENTRY", markerX + 5, entryY - 6);

      if (!position.closed && Array.isArray(position.tpLevels)) {
        position.tpLevels.forEach((levelPrice, levelIndex) => {
          const levelY = priceToY(Number(levelPrice), layout);
          context.strokeStyle = levelIndex === position.tpLevels.length - 1
            ? "rgba(56, 217, 150, 0.95)"
            : "rgba(56, 217, 150, 0.58)";
          context.lineWidth = levelIndex === position.tpLevels.length - 1 ? 0.9 : 0.7;
          context.beginPath();
          context.moveTo(markerX, levelY);
          context.lineTo(rightX, levelY);
          context.stroke();
          context.fillStyle = "#38d996";
          context.textAlign = "right";
          context.fillText(`TP${levelIndex + 1} ${Number(levelPrice).toFixed(2)}`, rightX - 3, levelY - 4);
        });
      }

      if (position.closed) {
        const tpLevels = Array.isArray(position.tpLevels) ? position.tpLevels : [];
        const maxReached = tpLevels.length ? Math.max(...tpLevels.map(Number)) : null;
        if (Number.isFinite(maxReached)) {
          const maxY = priceToY(maxReached, layout);
          const greenTop = Math.min(entryY, maxY);
          context.fillStyle = "rgba(56, 217, 150, 0.035)";
          context.fillRect(markerX, greenTop, rightX - markerX, Math.max(1, Math.abs(entryY - maxY)));
        }
        context.fillStyle = "#ff6874";
        context.textAlign = "center";
        context.font = "800 8px ui-monospace, Consolas, monospace";
        context.fillText("CLOSED", markerX + (rightX - markerX) / 2, entryY + 10);
      }

      if (Number.isFinite(position.stopLoss)) {
        const stopY = priceToY(position.stopLoss, layout);
        const topY = Math.min(entryY, stopY);
        context.fillStyle = "rgba(255, 104, 116, 0.12)";
        context.fillRect(markerX, topY, rightX - markerX, Math.max(1, Math.abs(entryY - stopY)));
        context.strokeStyle = "rgba(255, 104, 116, 0.90)";
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(markerX, stopY);
        context.lineTo(rightX, stopY);
        context.stroke();
        context.fillStyle = "#ff6874";
        context.textAlign = "right";
        context.font = "9px ui-monospace, Consolas, monospace";
        context.fillText(`SL ${position.stopLoss.toFixed(2)}`, rightX - 3, stopY + 12);
      }
    }

    context.restore();
  }

  async function loadSignal() {
    const id = ++requestId;
    const accessToken = await window.getClerkSessionToken();
    if (!accessToken) {
      setStatus("Нэвтрэх шаардлагатай");
      return;
    }
    const selectedMarket = marketInput.value === "gold" ? "futures" : marketInput.value;
    const params = new URLSearchParams({
      market: selectedMarket,
      symbol: symbolInput.value.trim().toUpperCase(),
      interval: intervalInput.value
    });
    try {
      setStatus("Vanguard signal ачаалж байна...");
      const response = await fetch(`/api/vanguard-signal?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store"
      });
      if (id !== requestId) return;
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Vanguard signal unavailable");
      candles = Array.isArray(payload.candles) ? payload.candles : [];
      positions = Array.isArray(payload.positions) ? payload.positions : [];
      setStatus(`${payload.symbol} · ${payload.market} · ${payload.interval} · Vanguard LIVE`);
      draw();
    } catch (error) {
      setStatus(error.message);
    }
  }

  marketInput.addEventListener("change", loadSignal);
  symbolInput.addEventListener("change", loadSignal);
  intervalInput.addEventListener("change", loadSignal);
  reloadButton?.addEventListener("click", loadSignal);
  window.addEventListener("resize", draw);
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    visibleCount = Math.max(20, Math.min(300, visibleCount + (event.deltaY > 0 ? 10 : -10)));
    draw();
  }, { passive: false });

  timer = window.setInterval(loadSignal, 10000);
  window.addEventListener("beforeunload", () => window.clearInterval(timer));
  loadSignal();
})();
