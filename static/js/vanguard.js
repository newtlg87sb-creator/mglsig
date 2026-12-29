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
  let candleRefreshTimer = null;
  let requestInProgress = false;
  let chartSelection = "";
  let lastCandleSignature = "";
  let activeRequestSignature = "";
  let lastSuccessfulCandleSignature = "";
  let refreshPending = false;
  let lastRequestAt = 0;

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
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    if (overlay.width !== width || overlay.height !== height) {
      overlay.width = width;
      overlay.height = height;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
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
    const allCandles = layout.allCandles || [];
    const candleIndices = new Map(
      allCandles.map((candle, index) => [Number(candle[0]), index]),
    );
    const indexAtTime = timestamp => {
      const time = Number(timestamp);
      if (!Number.isFinite(time) || !allCandles.length) return -1;
      if (time < Number(allCandles[0][0])) return -1;
      const exactIndex = candleIndices.get(time);
      if (Number.isInteger(exactIndex)) return exactIndex;
      let low = 0;
      let high = allCandles.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (Number(allCandles[middle][0]) <= time) low = middle + 1;
        else high = middle;
      }
      return Math.max(0, low - 1);
    };
    context.save();
    context.font = "9px ui-monospace, Consolas, monospace";
    context.textBaseline = "middle";

    for (const position of positions) {
      const isShort = position.side === "short";
      const entryColor = isShort ? "#f59e0b" : "#38d996";
      const entryIndex = Number.isFinite(Number(position.entryTime))
        ? indexAtTime(position.entryTime)
        : Number(position.entryIndex);
      if (!Number.isFinite(entryIndex)) continue;
      if (entryIndex < 0) continue;
      const visibleEnd = layout.start + layout.candles.length;
      const endIndex = Number.isFinite(Number(position.endTime))
        ? indexAtTime(position.endTime)
        : Number(position.endIndex);
      if (entryIndex >= visibleEnd || endIndex < layout.start) continue;

      const entryVisible = entryIndex >= layout.start;
      const markerX = indexToX(layout, Math.max(entryIndex, layout.start));
      const entryY = priceToY(layout, Number(position.entry));
      const endX = endIndex >= layout.start && endIndex < layout.start + layout.candles.length
        ? indexToX(layout, endIndex)
        : layout.plotLeft + layout.plotWidth;

      if (entryVisible) {
        context.fillStyle = entryColor;
        context.beginPath();
        if (isShort) {
          context.moveTo(markerX, entryY + 4);
          context.lineTo(markerX - 3, entryY - 2);
          context.lineTo(markerX + 3, entryY - 2);
          context.closePath();
        } else {
          context.arc(markerX, entryY, 2.5, 0, Math.PI * 2);
        }
        context.fill();
      }

      context.strokeStyle = isShort ? "rgba(245, 158, 11, 0.78)" : "rgba(56, 217, 150, 0.72)";
      context.lineWidth = 0.8;
      context.beginPath();
      context.moveTo(markerX, entryY);
      context.lineTo(endX, entryY);
      context.stroke();

      context.fillStyle = entryColor;
      context.textAlign = "left";
      context.font = "8px ui-monospace, Consolas, monospace";
      if (entryVisible) context.fillText(isShort ? "SHORT ENTRY" : "LONG ENTRY", markerX + 5, entryY - 6);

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
            `TP${levelIndex + 1}`,
            endX - 3,
            levelY - 4,
          );
        });
      }

      if (Array.isArray(position.tpLevels) && position.tpLevels.length) {
        const tpLevels = Array.isArray(position.tpLevels) ? position.tpLevels : [];
        const reachedTarget = tpLevels.length
          ? (isShort ? Math.min(...tpLevels.map(Number)) : Math.max(...tpLevels.map(Number)))
          : null;
        if (Number.isFinite(reachedTarget)) {
          const targetY = priceToY(layout, reachedTarget);
          const greenTop = Math.min(entryY, targetY);
          context.fillStyle = "rgba(56, 217, 150, 0.035)";
          context.fillRect(markerX, greenTop, endX - markerX, Math.max(1, Math.abs(entryY - targetY)));
          context.strokeStyle = "rgba(56, 217, 150, 0.72)";
          context.lineWidth = 0.8;
          context.strokeRect(markerX, greenTop, endX - markerX, Math.max(1, Math.abs(entryY - targetY)));
        }
      }

      if (position.closed) {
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
          `SL`,
          endX - 3,
          stopY + 12,
        );
      }
    }

    const timelineY = Math.max(layout.plotTop + 20, layout.plotBottom - 10);
    const timelineLeft = layout.plotLeft;
    const timelineRight = layout.plotLeft + layout.plotWidth;
    const timelinePositions = positions
      .filter(position => {
        const positionIndex = Number.isFinite(Number(position.entryIndex))
          ? Number(position.entryIndex)
          : Number(position.entryTime);
        return positionIndex >= layout.start && positionIndex < layout.start + layout.candles.length;
      })
      .sort((left, right) => {
        const leftClosed = left.closed === true || Number(left.stopLoss) === 0;
        const rightClosed = right.closed === true || Number(right.stopLoss) === 0;
        if (leftClosed !== rightClosed) return leftClosed ? 1 : -1;
        return Number(left.entryTime || 0) - Number(right.entryTime || 0);
      });

    if (timelinePositions.length) {
      context.strokeStyle = "rgba(148, 163, 184, 0.42)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(timelineLeft, timelineY);
      context.lineTo(timelineRight, timelineY);
      context.stroke();

      const spacing = timelinePositions.length === 1
        ? 0
        : Math.min(104, layout.plotWidth / Math.max(1, timelinePositions.length - 1));
      const timelineWidth = spacing * Math.max(0, timelinePositions.length - 1);
      const timelineStart = timelinePositions.length === 1
        ? (timelineLeft + timelineRight) / 2
        : timelineLeft + Math.max(0, (layout.plotWidth - timelineWidth) / 2);

      context.textAlign = "center";
      context.textBaseline = "middle";
      context.font = "800 8px ui-monospace, Consolas, monospace";
      timelinePositions.forEach((position, timelineIndex) => {
        const isClosed = position.closed === true || Number(position.stopLoss) === 0;
        const markerX = timelineStart + timelineIndex * spacing;
        context.strokeStyle = isClosed ? "#ff6874" : (position.side === "short" ? "#f59e0b" : "#38d996");
        context.fillStyle = isClosed ? "#ff6874" : (position.side === "short" ? "#f59e0b" : "#38d996");
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(markerX, timelineY - 4);
        context.lineTo(markerX, timelineY + 4);
        context.stroke();
        context.fillText(isClosed ? "CLOSED" : "OPEN", markerX, timelineY - 9);
      });
    }

    context.restore();
  }

  async function loadPositions() {
    const key = `${marketInput.value}|${symbolInput.value.trim().toUpperCase()}|${intervalInput.value}`;
    if (chartSelection !== key || !chartLayout?.allCandles?.length) return;
    const latestCandle = chartLayout.allCandles.at(-1);
    const candleSignature = `${key}|${latestCandle[0]}|${latestCandle[2]}|${latestCandle[3]}|${latestCandle[4]}`;
    if (requestInProgress) {
      if (candleSignature !== activeRequestSignature) refreshPending = true;
      return;
    }
    if (candleSignature === lastSuccessfulCandleSignature) return;
    if (Date.now() - lastRequestAt < 15000) return;
    requestInProgress = true;
    activeRequestSignature = candleSignature;
    lastRequestAt = Date.now();
    const id = ++requestId;
    try {
      const accessToken = await window.getSupabaseSessionToken();
      if (!accessToken) throw new Error("Sign in required");
      const selectedMarket = marketInput.value;
      const sourceCandles = chartLayout.allCandles.slice(-1000);
      const response = await fetch("/api/vanguard-signal", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          market: selectedMarket,
          symbol: symbolInput.value.trim().toUpperCase(),
          interval: intervalInput.value,
          candles: sourceCandles,
        }),
      });
      const payload = await response.json();
      if (id !== requestId) return;
      if (!response.ok) throw new Error(payload.error || "Vanguard signal unavailable");
      positions = Array.isArray(payload.positions) ? payload.positions : [];
      lastSuccessfulCandleSignature = candleSignature;
      draw();
    } catch (error) {
      console.error("[VANGUARD SIGNAL]", error.message);
      const statusElement = document.getElementById("status");
      if (statusElement) statusElement.textContent = `Vanguard signal: ${error.message}`;
    } finally {
      requestInProgress = false;
      const currentKey = `${marketInput.value}|${symbolInput.value.trim().toUpperCase()}|${intervalInput.value}`;
      if (currentKey !== key || (refreshPending && Date.now() - lastRequestAt >= 15000)) {
        refreshPending = false;
        loadPositions();
      } else if (refreshPending) {
        refreshPending = false;
      }
    }
  }

  window.addEventListener("paidSignalLayout", event => {
    chartLayout = event.detail;
    resize();
    chartSelection = `${event.detail.market || marketInput.value}|${String(
      event.detail.symbol || symbolInput.value,
    ).trim().toUpperCase()}|${event.detail.interval || intervalInput.value}`;
    const latestCandle = chartLayout.allCandles?.at(-1);
    const signature = latestCandle
      ? `${chartSelection}|${latestCandle[0]}|${latestCandle[2]}|${latestCandle[3]}|${latestCandle[4]}`
      : "";
    if (signature && signature !== lastCandleSignature) {
      lastCandleSignature = signature;
      window.clearTimeout(candleRefreshTimer);
      candleRefreshTimer = window.setTimeout(loadPositions, 500);
    }
  });
  marketInput.addEventListener("change", () => {
    requestId += 1;
    lastCandleSignature = "";
    lastSuccessfulCandleSignature = "";
    lastRequestAt = 0;
  });
  symbolInput.addEventListener("change", () => {
    requestId += 1;
    lastCandleSignature = "";
    lastSuccessfulCandleSignature = "";
    lastRequestAt = 0;
  });
  intervalInput.addEventListener("change", () => {
    requestId += 1;
    lastCandleSignature = "";
    lastSuccessfulCandleSignature = "";
    lastRequestAt = 0;
  });
  window.addEventListener("resize", resize);

  timer = window.setInterval(() => {
    loadPositions();
  }, 15000);
  window.addEventListener("beforeunload", () => {
    window.clearInterval(timer);
    window.clearTimeout(candleRefreshTimer);
  });
})();
