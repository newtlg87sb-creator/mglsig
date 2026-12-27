(() => {
    "use strict";

    const BRIDGE_URL = "wss://ws.mglsignal.com/ws/indicators";
    const marketInput = document.getElementById("market");
    const symbolInput = document.getElementById("symbol");
    const intervalInput = document.getElementById("interval");
    const reloadButton = document.getElementById("reload");
    const conditionEngine = window.MglSignalConditions;

    if (!marketInput || !symbolInput || !intervalInput) return;

    const style = document.createElement("style");
    style.textContent = `
        .paid-live-signal {
            position: absolute;
            z-index: 4;
            right: 12px;
            bottom: 12px;
            width: min(280px, calc(100% - 24px));
            border: 1px solid #293443;
            border-radius: 8px;
            background: rgba(8, 11, 16, .94);
            box-shadow: 0 10px 30px rgba(0, 0, 0, .28);
            color: #dce5ef;
            font: 10px/1.45 ui-monospace, Consolas, monospace;
            backdrop-filter: blur(8px);
        }
        .paid-live-signal header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 7px 9px;
            border-bottom: 1px solid #222b38;
        }
        .paid-live-signal .signal-title { color: #c5a059; font-weight: 800; }
        .paid-live-signal .signal-status { color: #708095; }
        .paid-live-signal .signal-status[data-state="live"] { color: #38d996; }
        .paid-live-signal .signal-status[data-state="error"] { color: #ff6874; }
        .paid-live-signal-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 1px 10px;
            padding: 6px 9px 8px;
        }
        .paid-live-signal-grid span { color: #708095; }
        .paid-live-signal-grid b { float: right; color: #dce5ef; font-weight: 600; }
        .paid-live-signal-grid .signal-direction {
            grid-column: 1 / -1;
            margin-top: 3px;
            padding-top: 5px;
            border-top: 1px solid #222b38;
            color: #708095;
        }
        .paid-live-signal-grid .signal-direction strong {
            float: right;
            color: #708095;
        }
        .paid-live-signal-grid .signal-direction[data-direction="LONG"] strong { color: #38d996; }
        .paid-live-signal-grid .signal-direction[data-direction="SHORT"] strong { color: #ff6874; }
        .paid-position-canvas {
            position: absolute;
            z-index: 3;
            inset: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
        }
        @media (max-width: 640px) {
            .paid-live-signal { width: 235px; }
        }
    `;
    document.head.appendChild(style);

    const chartFrame = document.querySelector(".chart-frame");
    if (!chartFrame) return;

    const panel = document.createElement("section");
    panel.className = "paid-live-signal";
    panel.setAttribute("aria-label", "Live MACD peak signal");
    panel.innerHTML = `
        <header>
            <span class="signal-title">LIVE MACD SIGNAL</span>
            <span class="signal-status" data-state="connecting">HOLDOLJ BAINA</span>
        </header>
        <div class="paid-live-signal-grid">
            <span>Peak <b id="paid-macd-peak">—</b></span>
            <span>Peak price <b id="paid-macd-peak-price">—</b></span>
            <span>Trough <b id="paid-macd-trough">—</b></span>
            <span>Trough price <b id="paid-macd-trough-price">—</b></span>
            <span>MAV <b id="paid-macd-mav">—</b></span>
            <span>Cross <b id="paid-macd-cross">—</b></span>
            <div class="signal-direction" id="paid-signal-direction" data-direction="NONE">
                Direction <strong>WAIT</strong>
            </div>
        </div>
    `;
    chartFrame.appendChild(panel);

    const positionCanvas = document.createElement("canvas");
    positionCanvas.className = "paid-position-canvas";
    positionCanvas.setAttribute("aria-hidden", "true");
    chartFrame.appendChild(positionCanvas);
    const positionContext = positionCanvas.getContext("2d");

    const statusElement = panel.querySelector(".signal-status");
    const peakElement = panel.querySelector("#paid-macd-peak");
    const peakPriceElement = panel.querySelector("#paid-macd-peak-price");
    const troughElement = panel.querySelector("#paid-macd-trough");
    const troughPriceElement = panel.querySelector("#paid-macd-trough-price");
    const mavElement = panel.querySelector("#paid-macd-mav");
    const crossElement = panel.querySelector("#paid-macd-cross");
    const directionElement = panel.querySelector("#paid-signal-direction");

    let socket = null;
    let reconnectTimer = null;
    let reconnectDelay = 1000;
    let connectionId = 0;
    let latestCandle = null;
    let previousOpenMatch = { LONG: false, SHORT: false };
    let permissionState = null;
    let activePosition = null;
    let positionCandles = [];

    function setStatus(message, stateName) {
        statusElement.textContent = message;
        statusElement.dataset.state = stateName;
    }

    function calculateEma(values, span) {
        if (!Array.isArray(values) || !values.length) return [];
        const alpha = 2 / (span + 1);
        const result = [];
        let previous = Number(values[0]);
        result.push(previous);
        for (let index = 1; index < values.length; index += 1) {
            previous = (alpha * Number(values[index])) + ((1 - alpha) * previous);
            result.push(previous);
        }
        return result;
    }

    function calculateMacdSeries(klines, fast, slow, signal) {
        const closes = klines.map((kline) => Number(kline[4]));
        const fastEma = calculateEma(closes, fast);
        const slowEma = calculateEma(closes, slow);
        const macd = fastEma.map((value, index) => value - slowEma[index]);
        const macdSignal = calculateEma(macd, signal);
        return [macd, macdSignal];
    }

    function calculateMacdPeaks(klines, fast = 12, slow = 26, signal = 9) {
        const [macdLine] = calculateMacdSeries(klines, fast, slow, signal);
        if (!macdLine.length) return null;

        const offset = klines.length - macdLine.length;
        const pointAt = (index) => {
            const klineIndex = index + offset;
            if (klineIndex < 0 || klineIndex >= klines.length) return null;
            return {
                macd_value: macdLine[index],
                price: Number(klines[klineIndex][1]),
            };
        };

        let macdPeak = null;
        let macdTrough = null;
        let previousMacdPeak = null;
        let previousMacdTrough = null;
        let activePeak = null;
        let activeTrough = null;
        let lastPeak = null;
        let lastTrough = null;
        const closedLength = Math.max(0, macdLine.length - 1);

        for (let index = 0; index < closedLength; index += 1) {
            const value = macdLine[index];
            const previous = index ? macdLine[index - 1] : 0;
            const point = pointAt(index);

            if (previous >= 0 && value < 0) {
                if (activePeak) {
                    previousMacdPeak = macdPeak;
                    macdPeak = activePeak;
                }
                activePeak = null;
                activeTrough = { ...point, segment_min_price: Number(klines[index + offset][1]) };
            } else if (previous <= 0 && value > 0) {
                if (activeTrough) {
                    previousMacdTrough = macdTrough;
                    macdTrough = activeTrough;
                }
                activeTrough = null;
                activePeak = { ...point, segment_max_price: Number(klines[index + offset][1]) };
            } else if (value > 0) {
                const openPrice = Number(klines[index + offset][1]);
                if (!activePeak) {
                    activePeak = { ...point, segment_max_price: openPrice };
                } else {
                    activePeak.segment_max_price = Math.max(activePeak.segment_max_price, openPrice);
                    if (point.macd_value > activePeak.macd_value) {
                        activePeak = { ...point, segment_max_price: activePeak.segment_max_price };
                    }
                }
            } else if (value < 0) {
                const openPrice = Number(klines[index + offset][1]);
                if (!activeTrough) {
                    activeTrough = { ...point, segment_min_price: openPrice };
                } else {
                    activeTrough.segment_min_price = Math.min(activeTrough.segment_min_price, openPrice);
                    if (point.macd_value < activeTrough.macd_value) {
                        activeTrough = { ...point, segment_min_price: activeTrough.segment_min_price };
                    }
                }
            }
        }

        const latestClosed = macdLine.length > 1 ? macdLine.at(-2) : null;
        if (latestClosed > 0) lastPeak = activePeak;
        if (latestClosed < 0) lastTrough = activeTrough;

        const peakValue = macdPeak ? macdPeak.macd_value : 0;
        const troughValue = macdTrough ? macdTrough.macd_value : 0;
        return {
            mpk: peakValue.toFixed(8),
            mpkp: macdPeak ? macdPeak.price.toFixed(2) : "0.00",
            mpkpmax: macdPeak ? macdPeak.segment_max_price.toFixed(2) : "0.00",
            pmpk: previousMacdPeak ? previousMacdPeak.macd_value.toFixed(8) : null,
            pmpkp: previousMacdPeak ? previousMacdPeak.price.toFixed(2) : null,
            pmpkpmax: previousMacdPeak ? previousMacdPeak.segment_max_price.toFixed(2) : null,
            mtr: troughValue.toFixed(8),
            mtrp: macdTrough ? macdTrough.price.toFixed(2) : "0.00",
            mtrpmin: macdTrough ? macdTrough.segment_min_price.toFixed(2) : "0.00",
            pmtr: previousMacdTrough ? previousMacdTrough.macd_value.toFixed(8) : null,
            pmtrp: previousMacdTrough ? previousMacdTrough.price.toFixed(2) : null,
            pmtrpmin: previousMacdTrough ? previousMacdTrough.segment_min_price.toFixed(2) : null,
            mlpk: lastPeak ? lastPeak.macd_value.toFixed(8) : null,
            mlpkp: lastPeak ? lastPeak.price.toFixed(2) : null,
            mltr: lastTrough ? lastTrough.macd_value.toFixed(8) : null,
            mltrp: lastTrough ? lastTrough.price.toFixed(2) : null,
            mav: ((peakValue + troughValue) / 2).toFixed(8),
        };
    }

    function displayPeaks(peaks, indicators) {
        if (!peaks) return;
        peakElement.textContent = peaks.mpk;
        peakPriceElement.textContent = peaks.mpkp;
        troughElement.textContent = peaks.mtr;
        troughPriceElement.textContent = peaks.mtrp;
        mavElement.textContent = peaks.mav;
        const macd = Number(indicators?.macd?.ml1r);
        const signal = Number(indicators?.macd?.ms1r);
        if (Number.isFinite(macd) && Number.isFinite(signal)) {
            const crossedUp = indicators.macd.mlsuc === true;
            const crossedDown = indicators.macd.mlsdc === true;
            crossElement.textContent = crossedUp ? "UP" : crossedDown ? "DOWN" : macd > signal ? "ABOVE" : "BELOW";
        } else {
            crossElement.textContent = "—";
        }
    }

    function calculatePositiveMacdSegments(klines, fast = 12, slow = 26, signalPeriod = 9) {
        const [macdLine] = calculateMacdSeries(klines, fast, slow, signalPeriod);
        const offset = klines.length - macdLine.length;
        const segments = [];
        let active = null;

        macdLine.forEach((value, index) => {
            const klineIndex = index + offset;
            if (klineIndex < 0 || klineIndex >= klines.length) return;
            const openPrice = Number(klines[klineIndex][1]);
            if (value > 0) {
                if (!active) active = { start: klineIndex, end: klineIndex, maxPrice: openPrice };
                active.end = klineIndex;
                active.maxPrice = Math.max(active.maxPrice, openPrice);
            } else if (active) {
                segments.push({ ...active });
                active = null;
            }
        });

        if (active) segments.push({ ...active, active: true });
        return {
            segments,
            latestValue: macdLine.at(-1),
        };
    }

    function updateActivePosition(peaks, candles) {
        positionCandles = candles;
        if (!peaks) {
            drawActivePosition();
            return;
        }

        const currentMax = Number(peaks.mpkpmax);
        const previousMax = Number(peaks.pmpkpmax);
        const stopLoss = Number(peaks.pmtrpmin);
        const { segments, latestValue } = calculatePositiveMacdSegments(candles);

        if (Number.isFinite(currentMax) && Number.isFinite(previousMax) &&
            currentMax > previousMax) {
            const signature = `${candles.at(-1)?.[0]}-${currentMax}-${previousMax}-${stopLoss}`;
            if (!activePosition || activePosition.signature !== signature) {
                const positiveSegment = segments.filter((segment) => segment.active).at(-1)
                    || segments.at(-1);
                const tp1 = positiveSegment ? positiveSegment.maxPrice : currentMax;
                activePosition = {
                    signature,
                    entry: currentMax,
                    stopLoss: Number.isFinite(stopLoss) && stopLoss > 0 ? stopLoss : null,
                    tp1,
                    tp2: null,
                    segmentStart: positiveSegment?.start ?? Math.max(0, candles.length - 1),
                    segmentEnd: positiveSegment?.end ?? Math.max(0, candles.length - 1),
                    waiting: false,
                };
            }
        }

        if (activePosition) {
            if (Number.isFinite(latestValue) && latestValue < 0) {
                activePosition.waiting = true;
            } else {
                const positiveSegment = segments.filter((segment) => segment.active).at(-1)
                    || segments.at(-1);
                if (positiveSegment) {
                    activePosition.waiting = false;
                    activePosition.segmentStart = positiveSegment.start;
                    activePosition.segmentEnd = positiveSegment.end;
                    if (positiveSegment.maxPrice > activePosition.tp1) {
                        activePosition.tp2 = positiveSegment.maxPrice;
                    } else {
                        activePosition.tp2 = Number.isFinite(activePosition.tp2)
                            ? activePosition.tp2
                            : null;
                    }
                }
            }
        }

        drawActivePosition();
    }

    function resizePositionCanvas() {
        if (!positionContext) return;
        const rect = positionCanvas.getBoundingClientRect();
        const ratio = window.devicePixelRatio || 1;
        positionCanvas.width = Math.max(1, Math.round(rect.width * ratio));
        positionCanvas.height = Math.max(1, Math.round(rect.height * ratio));
        positionContext.setTransform(ratio, 0, 0, ratio, 0, 0);
        drawActivePosition();
    }

    function drawActivePosition() {
        if (!positionContext) return;
        const rect = positionCanvas.getBoundingClientRect();
        positionContext.clearRect(0, 0, rect.width, rect.height);
        if (!activePosition || !positionCandles.length) return;

        const visibleCandles = positionCandles.slice(-100);
        if (!visibleCandles.length) return;
        const plotLeft = 12;
        const plotRight = rect.width - 60;
        const plotTop = 28;
        const plotBottom = rect.height - 30;
        const prices = visibleCandles.flatMap((candle) =>
            [Number(candle[2]), Number(candle[3])].filter(Number.isFinite)
        );
        const extraPrices = [
            activePosition.entry,
            activePosition.stopLoss,
            activePosition.tp1,
            activePosition.tp2,
        ].filter((value) => Number.isFinite(value));
        prices.push(...extraPrices);
        let minPrice = Math.min(...prices);
        let maxPrice = Math.max(...prices);
        if (maxPrice <= minPrice) maxPrice = minPrice + 1;

        const priceToY = (price) =>
            plotBottom - ((price - minPrice) / (maxPrice - minPrice)) * (plotBottom - plotTop);
        const timestamps = visibleCandles.map((candle) => Number(candle[0]));
        const startTime = timestamps[0];
        const endTime = timestamps[timestamps.length - 1];
        const timeSpan = endTime - startTime;
        const timeToX = (timestamp) => timeSpan > 0
            ? plotLeft + ((timestamp - startTime) / timeSpan) * (plotRight - plotLeft)
            : plotRight;

        const segmentCandle = positionCandles[activePosition.segmentEnd]
            || positionCandles.at(-1);
        const markerX = timeToX(Number(segmentCandle[0]));
        const entryY = priceToY(activePosition.entry);

        positionContext.save();
        positionContext.lineWidth = 1.2;
        positionContext.setLineDash([5, 4]);

        if (Number.isFinite(activePosition.stopLoss)) {
            const stopY = priceToY(activePosition.stopLoss);
            positionContext.strokeStyle = "#ff6874";
            positionContext.beginPath();
            positionContext.moveTo(plotLeft, stopY);
            positionContext.lineTo(plotRight, stopY);
            positionContext.stroke();
            positionContext.setLineDash([]);
            positionContext.fillStyle = "#ff6874";
            positionContext.font = "9px ui-monospace, Consolas, monospace";
            positionContext.textAlign = "right";
            positionContext.fillText(`SL ${activePosition.stopLoss.toFixed(2)}`, plotRight - 3, stopY - 3);
        }

        positionContext.strokeStyle = "#38d996";
        positionContext.setLineDash([5, 4]);
        const tp1Y = priceToY(activePosition.tp1);
        positionContext.beginPath();
        positionContext.moveTo(markerX, tp1Y);
        positionContext.lineTo(plotRight, tp1Y);
        positionContext.stroke();
        positionContext.setLineDash([]);
        positionContext.fillStyle = "#38d996";
        positionContext.textAlign = "right";
        positionContext.fillText(`TP1 ${activePosition.tp1.toFixed(2)}`, plotRight - 3, tp1Y - 3);

        if (Number.isFinite(activePosition.tp2)) {
            positionContext.strokeStyle = "#56f0a5";
            positionContext.setLineDash([2, 3]);
            const tp2Y = priceToY(activePosition.tp2);
            positionContext.beginPath();
            positionContext.moveTo(markerX, tp2Y);
            positionContext.lineTo(plotRight, tp2Y);
            positionContext.stroke();
            positionContext.setLineDash([]);
            positionContext.fillStyle = "#56f0a5";
            positionContext.fillText(`TP2 ${activePosition.tp2.toFixed(2)}`, plotRight - 3, tp2Y - 3);
        }

        positionContext.fillStyle = "#38d996";
        positionContext.beginPath();
        positionContext.arc(markerX, entryY, 4, 0, Math.PI * 2);
        positionContext.fill();
        positionContext.fillText(
            activePosition.waiting ? "LONG WAIT" : "LONG",
            markerX + 7,
            entryY - 7,
        );
        positionContext.restore();
    }

    function evaluateSnapshot(indicators, candle) {
        if (!conditionEngine || !indicators) return;
        let config;
        try {
            config = conditionEngine.loadConfig(window.localStorage);
        } catch (error) {
            config = conditionEngine.getDefaultConfig();
        }
        if (!permissionState) {
            permissionState = conditionEngine.createPermissionState(config);
        }
        const result = conditionEngine.evaluateSnapshotRules(
            config,
            indicators,
            candle,
            {
                market: marketInput.value,
                symbol: symbolInput.value.trim().toUpperCase(),
                interval: intervalInput.value,
            },
            permissionState,
        );
        if (!result) return;
        permissionState = result.permissionState;

        let direction = "NONE";
        for (const candidate of ["LONG", "SHORT"]) {
            const matches = result[candidate].open;
            const triggered = matches && !previousOpenMatch[candidate];
            previousOpenMatch[candidate] = matches;
            if (triggered) direction = candidate;
        }
        directionElement.dataset.direction = direction;
        directionElement.querySelector("strong").textContent =
            direction === "NONE"
                ? (result.LONG.open ? "LONG" : result.SHORT.open ? "SHORT" : "WAIT")
                : direction;
    }

    function closeSocket(reason) {
        connectionId += 1;
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
        if (socket && socket.readyState < WebSocket.CLOSING) {
            socket.close(1000, reason);
        }
        socket = null;
    }

    function scheduleReconnect() {
        const id = connectionId;
        setStatus("DASIN HOLBOJ BAINA", "connecting");
        const delay = reconnectDelay;
        reconnectDelay = Math.min(reconnectDelay * 2, 30000);
        reconnectTimer = window.setTimeout(() => {
            reconnectTimer = null;
            if (id === connectionId) connect();
        }, delay);
    }

    function connect() {
        closeSocket("Settings changed");
        const id = connectionId;
        const market = marketInput.value;
        const symbol = symbolInput.value.trim().toUpperCase();
        const interval = intervalInput.value;

        if (!symbol) {
            setStatus("SYMBOL BUURUU", "error");
            return;
        }

        previousOpenMatch = { LONG: false, SHORT: false };
        permissionState = null;
        latestCandle = null;
        activePosition = null;
        positionCandles = [];
        drawActivePosition();

        const url = new URL(BRIDGE_URL);
        url.searchParams.set("market", market);
        url.searchParams.set("symbol", symbol);
        url.searchParams.set("interval", interval);
        url.searchParams.set("include_candles", "1");

        setStatus("HULEEJ BAINA", "connecting");
        socket = new WebSocket(url.toString());

        socket.addEventListener("open", () => {
            if (id !== connectionId) return;
            reconnectDelay = 1000;
        });

        socket.addEventListener("message", (event) => {
            if (id !== connectionId) return;
            let payload;
            try {
                payload = JSON.parse(event.data);
            } catch (error) {
                return;
            }

            if (payload?.type === "error") {
                setStatus("BRIDGE ALDAA", "error");
                return;
            }

            if (payload?.type === "snapshot") {
                if (Array.isArray(payload.candles) && payload.candles.length) {
                    const candles = payload.candles
                        .map((candle) => candle.map(Number))
                        .filter((candle) => candle.every(Number.isFinite));
                    latestCandle = candles.at(-1) || null;
                    const localPeaks = calculateMacdPeaks(candles);
                    const peaks = payload.indicators?.macdPeaks || localPeaks;
                    displayPeaks(peaks, payload.indicators);
                    updateActivePosition(peaks, candles);
                } else {
                    displayPeaks(payload.indicators?.macdPeaks, payload.indicators);
                    updateActivePosition(payload.indicators?.macdPeaks, positionCandles);
                }
                if (payload.indicators) evaluateSnapshot(payload.indicators, latestCandle);
                setStatus("LIVE", "live");
            } else if (payload?.type === "candle" && Array.isArray(payload.candle)) {
                latestCandle = payload.candle.map(Number);
                if (payload.indicators) {
                    displayPeaks(payload.indicators.macdPeaks, payload.indicators);
                    if (positionCandles.length) {
                        const timestamp = latestCandle[0];
                        const index = positionCandles.findIndex((candle) => candle[0] === timestamp);
                        if (index >= 0) positionCandles[index] = latestCandle;
                        else positionCandles = [...positionCandles, latestCandle].slice(-3000);
                        updateActivePosition(payload.indicators.macdPeaks, positionCandles);
                    }
                    evaluateSnapshot(payload.indicators, latestCandle);
                }
                setStatus("LIVE", "live");
            }
        });

        socket.addEventListener("close", () => {
            if (id !== connectionId) return;
            socket = null;
            scheduleReconnect();
        });

        socket.addEventListener("error", () => {
            if (id !== connectionId) return;
            setStatus("WEBSOCKET ALDAA", "error");
        });
    }

    marketInput.addEventListener("change", connect);
    symbolInput.addEventListener("change", connect);
    intervalInput.addEventListener("change", connect);
    reloadButton?.addEventListener("click", () => window.setTimeout(connect, 100));
    window.addEventListener("beforeunload", () => closeSocket("Page unload"));
    window.addEventListener("resize", resizePositionCanvas);

    let lastSelection = "";
    window.setInterval(() => {
        const selection = `${marketInput.value}|${symbolInput.value.trim().toUpperCase()}|${intervalInput.value}`;
        if (selection !== lastSelection) {
            lastSelection = selection;
            connect();
        }
    }, 500);

    window.requestAnimationFrame(resizePositionCanvas);
    connect();
})();
