(() => {
  "use strict";

  const chartFrame = document.querySelector(".chart-frame");
  if (!chartFrame) return;

  const marketInput = document.getElementById("market");
  const symbolInput = document.getElementById("symbol");
  const intervalInput = document.getElementById("interval");
  const marginInput = document.getElementById("trade-margin");
  const leverageInput = document.getElementById("trade-leverage");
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
  const goldQuantityOzAt001Lot = 1;
  const goldUsdAt001Lot = 10;

  function setDefaultTradeSettings(market) {
    if (market === "spot") {
      if (marginInput) marginInput.value = "6";
      if (leverageInput) leverageInput.value = "1";
    } else if (market === "futures") {
      if (marginInput) marginInput.value = "0.30";
      if (leverageInput) leverageInput.value = "20";
    }
  }

  function getTradeMetrics() {
    const market = marketInput.value;
    const margin = marginInput ? Number(marginInput.value) : 0;
    const leverage = leverageInput ? Number(leverageInput.value) : 1;
    if (market === "futures") {
      return {
        market,
        positionSize: Number.isFinite(margin) && margin > 0
          ? margin * (Number.isFinite(leverage) && leverage > 0 ? leverage : 1)
          : 6,
        margin: Number.isFinite(margin) && margin > 0 ? margin : 0.30,
        leverage: Number.isFinite(leverage) && leverage > 0 ? leverage : 20,
      };
    }
    return {
      market,
      positionSize: Number.isFinite(margin) && margin > 0 ? margin : 6,
      margin: Number.isFinite(margin) && margin > 0 ? margin : 6,
      leverage: 1,
    };
  }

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

    // Keep status labels below the chart's time-axis labels.
    const statusTop = layout.plotBottom - 25;
    context.strokeStyle = "rgba(109, 128, 151, 0.42)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(layout.plotLeft, statusTop);
    context.lineTo(layout.plotLeft + layout.plotWidth, statusTop);
    context.stroke();

    for (const position of positions) {
      const isShort = position.side === "short";
      const isGold = marketInput.value === "gold" ||
        symbolInput.value.trim().toUpperCase() === "XAUUSD";
      const isFutures = marketInput.value === "futures";
      const isSpot = marketInput.value === "spot";
      const tradeMetrics = getTradeMetrics();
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

      context.save();
      context.globalAlpha = position.closed ? 0.3 : 1;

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
      const entryLabel = isShort ? "SHORT ENTRY" : "LONG ENTRY";
      if (entryVisible) {
        const tradeLabel = isFutures
          ? `${entryLabel} · $${tradeMetrics.margin.toFixed(2)} · ${tradeMetrics.leverage}x`
          : isSpot
            ? `${entryLabel} · $${tradeMetrics.positionSize.toFixed(2)}`
            : isGold
              ? `${entryLabel} · 0.01 LOT · $${goldUsdAt001Lot.toFixed(2)}`
              : entryLabel;
        context.fillText(
          tradeLabel,
          markerX + 5,
          entryY - 6,
        );
      }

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
          const entryPrice = Number(position.entry);
          const moveRatio = entryPrice > 0
            ? (isShort
              ? (entryPrice - Number(levelPrice)) / entryPrice
              : (Number(levelPrice) - entryPrice) / entryPrice)
            : 0;
          const profitUsd = isGold
            ? moveRatio * goldUsdAt001Lot
            : tradeMetrics.positionSize * moveRatio;
          const profitPercent = isGold
            ? (profitUsd / goldUsdAt001Lot) * 100
            : isFutures
              ? (profitUsd / tradeMetrics.margin) * 100
              : (profitUsd / tradeMetrics.positionSize) * 100;
          const profitLabel = Number.isFinite(profitUsd) && Number.isFinite(profitPercent)
            ? ` ${profitPercent >= 0 ? "+" : "-"}${Math.abs(profitPercent).toFixed(2)}% · ${profitUsd >= 0 ? "+" : "-"}$${Math.abs(profitUsd).toFixed(2)}`
            : "";
          context.fillText(
            `TP${levelIndex + 1}${profitLabel}`,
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

      const status = position.closed ? "CLOSED" : "OPENED";
      const statusColor = position.closed ? "#ff6874" : "#38d996";
      const boxWidth = 64;
      const boxHeight = 12;
      const desiredCenter = markerX + (endX - markerX) / 2;
      const boxX = Math.max(
        layout.plotLeft,
        Math.min(layout.plotLeft + layout.plotWidth - boxWidth, desiredCenter - boxWidth / 2),
      );
      const boxY = statusTop + 4;

      context.strokeStyle = statusColor;
      context.lineWidth = 1;
      context.strokeRect(boxX + 0.5, boxY + 0.5, boxWidth - 1, boxHeight - 1);
      context.fillStyle = "#080b10";
      context.fillRect(boxX + 1.5, boxY + 1.5, boxWidth - 3, boxHeight - 3);
      context.fillStyle = statusColor;
      context.textAlign = "center";
      context.font = "700 8px ui-monospace, Consolas, monospace";
      context.fillText(status, boxX + boxWidth / 2, boxY + boxHeight / 2);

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
      context.restore();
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
      positions = Array.isArray(payload.positions)
        ? payload.positions.filter(position =>
          marketInput.value !== "spot" || position?.side !== "short")
        : [];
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
    setDefaultTradeSettings(marketInput.value);
    requestId += 1;
    lastCandleSignature = "";
    lastSuccessfulCandleSignature = "";
    lastRequestAt = 0;
  });
  setDefaultTradeSettings(marketInput.value);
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
