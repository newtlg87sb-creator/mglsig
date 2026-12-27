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
    let positionRecords = [];
    let chartLayout = null;
    let localPositionSignature = "";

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

    function findNextMacdNegativeIndex(klines, startIndex) {
        if (!Array.isArray(klines) || startIndex < 0) return klines.length - 1;
        const [macdLine] = calculateMacdSeries(klines, 12, 26, 9);
        const offset = klines.length - macdLine.length;
        for (let index = 1; index < macdLine.length; index += 1) {
            const klineIndex = index + offset;
            if (klineIndex > startIndex && macdLine[index] < 0) {
                return klineIndex;
            }
        }
        return klines.length - 1;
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

    function findMacdStopLoss(candles, entryCandleIndex) {
        if (!Array.isArray(candles) || entryCandleIndex < 1) return null;
        const [macdLine] = calculateMacdSeries(candles, 12, 26, 9);
        const offset = candles.length - macdLine.length;

        let stopIndex = null;
        let stopPrice = Infinity;
        for (let index = entryCandleIndex - 1; index >= 0; index -= 1) {
            const macdIndex = index - offset;
            if (macdIndex < 0) break;
            if (macdLine[macdIndex] >= 0) break;
            const openPrice = Number(candles[index][1]);
            if (Number.isFinite(openPrice) && openPrice < stopPrice) {
                stopPrice = openPrice;
                stopIndex = index;
            }
        }
        return stopIndex === null ? null : { candleIndex: stopIndex, price: stopPrice };
    }

    function findMacdPositiveCrossIndex(candles, throughCandleIndex) {
        if (!Array.isArray(candles) || throughCandleIndex < 1) return throughCandleIndex;
        const [macdLine] = calculateMacdSeries(candles, 12, 26, 9);
        const offset = candles.length - macdLine.length;
        let lastCrossIndex = throughCandleIndex;
        for (let index = 1; index < macdLine.length; index += 1) {
            const klineIndex = index + offset;
            if (klineIndex > throughCandleIndex) break;
            if (macdLine[index - 1] <= 0 && macdLine[index] > 0) {
                lastCrossIndex = klineIndex;
            }
        }
        return lastCrossIndex;
    }

    function applyLongStopClose(candles) {
        if (!Array.isArray(candles) || !positionRecords.length) return;
        for (const position of positionRecords) {
            if (position.closed) continue;
            const stopLoss = Number(position.stopLoss);
            const entryIndex = Number.isFinite(position.entryCandleIndex)
                ? position.entryCandleIndex
                : position.candleIndex;
            if (!Number.isFinite(stopLoss) || !Number.isFinite(entryIndex)) continue;

            for (let index = entryIndex + 1; index < candles.length; index += 1) {
                const openPrice = Number(candles[index]?.[1]);
                if (Number.isFinite(openPrice) && openPrice < stopLoss) {
                    position.closed = true;
                    position.closedCandleIndex = index;
                    position.closedAtPrice = openPrice;
                    position.endCandleIndex = index;
                    const reachedLevels = Array.isArray(position.tpLevels)
                        ? [...position.tpLevels]
                        : [position.tp1, position.tp2, position.tp3, position.tp4]
                            .filter((value) => Number.isFinite(value));
                    const levelCandleIndex = position.tpLevelCandleIndex || {};
                    const uniqueReachedLevels = [...new Set(reachedLevels.map(Number))]
                        .filter((value) => value > 0)
                        .filter((value) => {
                            const levelIndex = levelCandleIndex[String(value)];
                            return !Number.isFinite(levelIndex) || levelIndex <= index;
                        })
                        .sort((left, right) => left - right);
                    position.tpLevels = uniqueReachedLevels;
                    position.tp1 = uniqueReachedLevels[0] ?? position.tp1;
                    position.tp2 = uniqueReachedLevels[1] ?? null;
                    position.tp3 = uniqueReachedLevels[2] ?? null;
                    position.tp4 = uniqueReachedLevels[3] ?? null;
                    position.maxReachedTp = uniqueReachedLevels.at(-1) ?? null;
                    position.maxReachedTpLevel = uniqueReachedLevels.length
                        ? uniqueReachedLevels.length
                        : null;
                    break;
                }
            }
        }
    }

    function ensureTakeProfitLevels(position, price, candleIndex) {
        if (!position || position.closed || !Number.isFinite(Number(price))) return;
        const nextPrice = Number(price);
        if (nextPrice <= 0) return;

        if (!Array.isArray(position.tpLevels)) {
            const initial = [Number(position.tp1)];
            if (Number.isFinite(Number(position.tp2))) initial.push(Number(position.tp2));
            position.tpLevels = initial.filter((value, index, values) =>
                Number.isFinite(value) && value > 0 && values.indexOf(value) === index
            ).sort((left, right) => left - right);
        }

        const highest = position.tpLevels.at(-1);
        if (!highest || nextPrice > highest) {
            position.tpLevels.push(nextPrice);
            position.tpLevels.sort((left, right) => left - right);
        }

        position.tp1 = position.tpLevels[0] ?? position.tp1;
        position.tp2 = position.tpLevels[1] ?? null;
        position.tp3 = position.tpLevels[2] ?? null;
        position.tp4 = position.tpLevels[3] ?? null;
        position.tpLevelCandleIndex = position.tpLevelCandleIndex || {};
        position.tpLevelCandleIndex[String(nextPrice)] = Number.isFinite(candleIndex)
            ? candleIndex
            : position.segmentEnd ?? position.candleIndex;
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
                const entryCandleIndex = positiveSegment?.start ?? Math.max(0, candles.length - 1);
                const entry = Number(candles[entryCandleIndex]?.[1]);
                const stopLossPosition = findMacdStopLoss(candles, entryCandleIndex);
                activePosition = {
                    signature,
                    timestamp: Number(candles.at(-1)?.[0]),
                    candleIndex: entryCandleIndex,
                    entryCandleIndex,
                    stopLossCandleIndex: stopLossPosition?.candleIndex ?? null,
                    entry: Number.isFinite(entry) ? entry : currentMax,
                    stopLoss: stopLossPosition?.price
                        ?? (Number.isFinite(stopLoss) && stopLoss > 0 ? stopLoss : null),
                    tp1,
                    tp2: null,
                    tpLevels: [tp1].filter((value) => Number.isFinite(value) && value > 0),
                    tpLevelCandleIndex: {
                        [String(tp1)]: positiveSegment?.end ?? Math.max(0, candles.length - 1),
                    },
                    endCandleIndex: candles.length - 1,
                    segmentStart: positiveSegment?.start ?? Math.max(0, candles.length - 1),
                    segmentEnd: positiveSegment?.end ?? Math.max(0, candles.length - 1),
                    waiting: false,
                    negativeStarted: false,
                };
                const existingIndex = positionRecords.findIndex((position) =>
                    position.signature === activePosition.signature
                );
                if (existingIndex >= 0) {
                    positionRecords[existingIndex] = activePosition;
                } else {
                    positionRecords.push(activePosition);
                }
            }
        }

        if (activePosition) {
            activePosition.endCandleIndex =
                findNextMacdNegativeIndex(candles, activePosition.candleIndex);
            ensureTakeProfitLevels(
                activePosition,
                currentMax,
                activePosition.segmentEnd ?? activePosition.candleIndex,
            );
            if (Number.isFinite(latestValue) && latestValue < 0) {
                activePosition.waiting = true;
                if (!activePosition.negativeStarted) {
                    activePosition.negativeStarted = true;
                }
            } else {
                const positiveSegment = segments.filter((segment) => segment.active).at(-1)
                    || segments.at(-1);
                if (positiveSegment) {
                    activePosition.waiting = false;
                    activePosition.segmentStart = positiveSegment.start;
                    activePosition.segmentEnd = positiveSegment.end;
                    ensureTakeProfitLevels(
                        activePosition,
                        positiveSegment.maxPrice,
                        positiveSegment.end,
                    );
                }
            }
            const recordIndex = positionRecords.findIndex((position) =>
                position.signature === activePosition.signature
            );
            if (recordIndex >= 0) positionRecords[recordIndex] = activePosition;
        }
        applyLongStopClose(candles);

        window.__paidSignalDebug = {
            historyCount: 0,
            signalCount: positionRecords.length,
            records: positionRecords.map((position) => ({
                timestamp: position.timestamp,
                candleIndex: position.candleIndex,
                entry: position.entry,
                stopLoss: position.stopLoss,
                tp1: position.tp1,
                tp2: position.tp2,
                tp3: position.tp3 ?? null,
                tp4: position.tp4 ?? null,
                tpLevels: position.tpLevels ?? [],
                closed: position.closed === true,
                closedCandleIndex: position.closedCandleIndex ?? null,
                closedAtPrice: position.closedAtPrice ?? null,
                maxReachedTp: position.maxReachedTp ?? null,
                maxReachedTpLevel: position.maxReachedTpLevel ?? null,
            })),
        };
        drawActivePosition();
    }

    function rebuildHistoricalPositions(indicatorHistory, candles) {
        positionCandles = candles;
        positionRecords = [];
        if (!Array.isArray(indicatorHistory) || !indicatorHistory.length) {
            drawActivePosition();
            return;
        }

        const candleByTimestamp = new Map(
            candles.map((candle) => [Number(candle[0]), candle]),
        );
        let negativeSeen = false;

        for (const snapshot of [...indicatorHistory].sort(
            (left, right) => Number(left.timestamp) - Number(right.timestamp),
        )) {
            const timestamp = Number(snapshot.timestamp);
            const candle = candleByTimestamp.get(timestamp);
            if (!candle) continue;
            const peaks = snapshot.macdPeaks;
            const macd = snapshot.macd;
            if (!peaks) continue;

            const currentMax = Number(peaks.mpkpmax);
            const previousMax = Number(peaks.pmpkpmax);
            const stopLoss = Number(peaks.pmtrpmin);
            const closedMacd = Number(macd?.ml1r);

            if (Number.isFinite(currentMax) && Number.isFinite(previousMax) &&
                currentMax > previousMax) {
                const candleIndex = candles.findIndex((item) => Number(item[0]) === timestamp);
                const isDuplicate = positionRecords.some((position) =>
                    position.candleIndex === candleIndex ||
                    (Number(position.entry).toFixed(6) === currentMax.toFixed(6))
                );
                const entryCandleIndex = findMacdPositiveCrossIndex(candles, candleIndex);
                const entry = Number(candles[entryCandleIndex]?.[1]);
                if (!isDuplicate) positionRecords.push({
                    timestamp,
                    candleIndex: entryCandleIndex,
                    entryCandleIndex,
                    stopLossCandleIndex: null,
                    entry: Number.isFinite(entry) ? entry : Number(candle[1]),
                    stopLoss: Number.isFinite(stopLoss) && stopLoss > 0 ? stopLoss : null,
                    tp1: currentMax,
                    tp2: null,
                    tpLevels: [currentMax].filter((value) => Number.isFinite(value) && value > 0),
                    tpLevelCandleIndex: {
                        [String(currentMax)]: candleIndex,
                    },
                    waiting: false,
                    endCandleIndex: candleIndex,
                    signature: `${timestamp}-${currentMax}-${previousMax}-${stopLoss}`,
                    negativeStarted: false,
                });
                negativeSeen = false;
            }

            if (!positionRecords.length) continue;
            const position = positionRecords[positionRecords.length - 1];
            if (Number.isFinite(closedMacd) && closedMacd < 0) {
                position.waiting = true;
                negativeSeen = true;
                const negativeCandleIndex = candles.findIndex((item) =>
                    Number(item[0]) === timestamp
                );
                if (position.endCandleIndex === position.candleIndex &&
                    negativeCandleIndex >= position.candleIndex) {
                    position.endCandleIndex = negativeCandleIndex;
                    position.negativeStarted = true;
                }
            } else if (Number.isFinite(closedMacd) && closedMacd > 0) {
                if (position.waiting && negativeSeen) {
                    position.waiting = false;
                }
                position.tp1 = Math.max(
                    position.tp1,
                    Number(candle[1]),
                    Number.isFinite(currentMax) ? currentMax : 0,
                );
                ensureTakeProfitLevels(
                    position,
                    currentMax,
                    candleByTimestamp.get(timestamp)
                        ? candles.findIndex((item) => Number(item[0]) === timestamp)
                        : position.candleIndex,
                );
            }
        }

        positionRecords.forEach((position) => {
            const stopLossPosition = findMacdStopLoss(candles, position.entryCandleIndex ?? position.candleIndex);
            position.stopLossCandleIndex = stopLossPosition?.candleIndex ?? position.stopLossCandleIndex;
            if (stopLossPosition?.price) position.stopLoss = stopLossPosition.price;
            position.endCandleIndex =
                findNextMacdNegativeIndex(candles, position.candleIndex);
        });
        applyLongStopClose(candles);
        activePosition = positionRecords.length ? positionRecords[positionRecords.length - 1] : null;
        window.__paidSignalDebug = {
            historyCount: indicatorHistory.length,
            signalCount: positionRecords.length,
            records: positionRecords.map((position) => ({
                timestamp: position.timestamp,
                candleIndex: position.candleIndex,
                entry: position.entry,
                stopLoss: position.stopLoss,
                tp1: position.tp1,
                tp2: position.tp2,
            })),
        };
        setStatus(`LIVE · ${positionRecords.length} SIGNAL`, "live");
        drawActivePosition();
    }

    function rebuildLocalPositions(candles) {
        if (!Array.isArray(candles) || candles.length < 35) return;
        positionCandles = candles;

        const [macdLine] = calculateMacdSeries(candles, 12, 26, 9);
        const offset = candles.length - macdLine.length;
        let completedPeak = null;
        let previousPeak = null;
        let completedTrough = null;
        let previousTrough = null;
        let activePeak = null;
        let activeTrough = null;
        const records = [];

        for (let index = 0; index < macdLine.length - 1; index += 1) {
            const value = macdLine[index];
            const previous = index ? macdLine[index - 1] : 0;
            const klineIndex = index + offset;
            if (klineIndex < 0 || klineIndex >= candles.length) continue;
            const openPrice = Number(candles[klineIndex][1]);

            if (previous >= 0 && value < 0) {
                if (activePeak) {
                    previousPeak = completedPeak;
                    completedPeak = activePeak;
                    if (completedPeak.segmentMaxPrice > (previousPeak?.segmentMaxPrice ?? -Infinity)) {
                        for (const openPosition of records) {
                            if (openPosition.closed) continue;
                            const openEntryIndex = openPosition.entryCandleIndex
                                ?? openPosition.candleIndex;
                            if (openEntryIndex <= klineIndex) {
                                ensureTakeProfitLevels(
                                    openPosition,
                                    completedPeak.segmentMaxPrice,
                                    klineIndex,
                                );
                            }
                        }
                        const isDuplicate = records.some((position) =>
                            position.candleIndex === completedPeak.klineIndex ||
                            Number(position.entry).toFixed(6) ===
                                completedPeak.segmentMaxPrice.toFixed(6)
                        );
                        if (!isDuplicate) records.push({
                            timestamp: completedPeak.timestamp,
                            candleIndex: completedPeak.startKlineIndex ?? completedPeak.klineIndex,
                            entryCandleIndex: completedPeak.startKlineIndex ?? completedPeak.klineIndex,
                            stopLossCandleIndex: completedTrough?.klineIndex ?? null,
                            entry: Number(candles[
                                completedPeak.startKlineIndex ?? completedPeak.klineIndex
                            ]?.[1]),
                            stopLoss: Number.isFinite(completedTrough?.segmentMinPrice)
                                && completedTrough.segmentMinPrice > 0
                                ? completedTrough.segmentMinPrice
                                : null,
                            tp1: completedPeak.segmentMaxPrice,
                            tp2: null,
                            tpLevels: [completedPeak.segmentMaxPrice].filter(
                                (value) => Number.isFinite(value) && value > 0,
                            ),
                            tpLevelCandleIndex: {
                                [String(completedPeak.segmentMaxPrice)]:
                                    completedPeak.klineIndex,
                            },
                            endCandleIndex: completedPeak.klineIndex,
                            waiting: false,
                            negativeStarted: false,
                            signature: `local-${completedPeak.timestamp}-${completedPeak.segmentMaxPrice}`,
                        });
                        if (records.length) {
                            records[records.length - 1].endCandleIndex = klineIndex;
                            records[records.length - 1].negativeStarted = true;
                        }
                    }
                }
                activePeak = null;
                activeTrough = {
                    macdValue: value,
                    klineIndex,
                    timestamp: Number(candles[klineIndex][0]),
                    segmentMinPrice: openPrice,
                };
            } else if (previous <= 0 && value > 0) {
                if (activeTrough) {
                    previousTrough = completedTrough;
                    completedTrough = activeTrough;
                }
                activeTrough = null;
                activePeak = {
                    macdValue: value,
                    klineIndex,
                    startKlineIndex: klineIndex,
                    timestamp: Number(candles[klineIndex][0]),
                    segmentMaxPrice: openPrice,
                };
            } else if (value > 0) {
                if (!activePeak) {
                    activePeak = {
                        macdValue: value,
                        klineIndex,
                        startKlineIndex: klineIndex,
                        timestamp: Number(candles[klineIndex][0]),
                        segmentMaxPrice: openPrice,
                    };
                } else {
                    activePeak.segmentMaxPrice = Math.max(activePeak.segmentMaxPrice, openPrice);
                    if (value > activePeak.macdValue) {
                        activePeak = {
                            macdValue: value,
                            klineIndex,
                            startKlineIndex: activePeak.startKlineIndex,
                            timestamp: Number(candles[klineIndex][0]),
                            segmentMaxPrice: activePeak.segmentMaxPrice,
                        };
                    }
                }
            } else if (value < 0) {
                if (!activeTrough) {
                    activeTrough = {
                        macdValue: value,
                        klineIndex,
                        timestamp: Number(candles[klineIndex][0]),
                        segmentMinPrice: openPrice,
                    };
                } else {
                    activeTrough.segmentMinPrice = Math.min(activeTrough.segmentMinPrice, openPrice);
                    if (value < activeTrough.macdValue) {
                        activeTrough = {
                            macdValue: value,
                            klineIndex,
                            timestamp: Number(candles[klineIndex][0]),
                            segmentMinPrice: activeTrough.segmentMinPrice,
                        };
                    }
                }
            }

        }

        positionRecords = records;
        positionRecords.forEach((position) => {
            const stopLossPosition = findMacdStopLoss(
                candles,
                position.entryCandleIndex ?? position.candleIndex,
            );
            position.stopLossCandleIndex =
                stopLossPosition?.candleIndex ?? position.stopLossCandleIndex;
            if (stopLossPosition?.price) position.stopLoss = stopLossPosition.price;
            position.endCandleIndex =
                findNextMacdNegativeIndex(candles, position.candleIndex);
        });
        applyLongStopClose(candles);
        activePosition = positionRecords.length ? positionRecords[positionRecords.length - 1] : null;
        window.__paidSignalDebug = {
            source: "local-chart",
            candleCount: candles.length,
            signalCount: positionRecords.length,
            records: positionRecords.map((position) => ({
                timestamp: position.timestamp,
                candleIndex: position.candleIndex,
                entry: position.entry,
                stopLoss: position.stopLoss,
                tp1: position.tp1,
                tp2: position.tp2,
            })),
        };
        if (positionRecords.length) setStatus(`LIVE · ${positionRecords.length} SIGNAL`, "live");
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
        if (!positionRecords.length || !positionCandles.length || !chartLayout) return;

        const { plotLeft, plotTop, plotWidth, mainHeight, barWidth, start, candles } = chartLayout;
        const candleIndexInVisible = (timestamp) => {
            const index = candles.findIndex((candle) => Number(candle[0]) === Number(timestamp));
            return index >= 0 ? start + index : null;
        };
        const indexToX = (globalIndex) =>
            plotLeft + (globalIndex - start + 0.5) * barWidth;
        const priceToY = (price) =>
            plotTop + ((chartLayout.maxPrice - price) /
                (chartLayout.maxPrice - chartLayout.minPrice)) * mainHeight;

        positionContext.save();
        positionContext.font = "9px ui-monospace, Consolas, monospace";
        positionContext.textBaseline = "middle";

        for (const position of positionRecords) {
            const entryIndex = Number.isFinite(position.entryCandleIndex)
                ? position.entryCandleIndex
                : position.candleIndex;
            const visibleIndex = entryIndex;
            if (visibleIndex < start || visibleIndex >= start + candles.length) continue;
            const markerX = indexToX(visibleIndex);
            const entryY = priceToY(position.entry);
            const endIndex = Number.isFinite(position.endCandleIndex)
                ? position.endCandleIndex
                : start + candles.length - 1;
            const endX = endIndex >= start && endIndex < start + candles.length
                ? indexToX(endIndex)
                : plotLeft + plotWidth;

            positionContext.fillStyle = "#38d996";
            positionContext.beginPath();
            positionContext.arc(markerX, entryY, 4, 0, Math.PI * 2);
            positionContext.fill();
            positionContext.strokeStyle = "rgba(56, 217, 150, 0.85)";
            positionContext.lineWidth = 1.2;
            positionContext.beginPath();
            positionContext.moveTo(markerX, entryY);
            positionContext.lineTo(endX, entryY);
            positionContext.stroke();
            positionContext.textAlign = "left";
            positionContext.fillText("ENTRY", markerX + 7, entryY - 7);

            const tpLevels = Array.isArray(position.tpLevels) && position.tpLevels.length
                ? position.tpLevels
                : [position.tp1, position.tp2, position.tp3, position.tp4]
                    .filter((value) => Number.isFinite(value));
            const uniqueTpLevels = [...new Set(tpLevels.map(Number))]
                .filter((value) => value > 0)
                .sort((left, right) => left - right);

            if (!position.closed && uniqueTpLevels.length) {
                const targetPrice = uniqueTpLevels.at(-1);
                const targetY = priceToY(targetPrice);
                const topY = Math.min(entryY, targetY);
                positionContext.fillStyle = "rgba(56, 217, 150, 0.12)";
                positionContext.fillRect(markerX, topY, endX - markerX, Math.abs(entryY - targetY));

                uniqueTpLevels.forEach((levelPrice, levelIndex) => {
                    const levelY = priceToY(levelPrice);
                    positionContext.strokeStyle = levelIndex === uniqueTpLevels.length - 1
                        ? "rgba(56, 217, 150, 0.95)"
                        : "rgba(56, 217, 150, 0.58)";
                    positionContext.lineWidth = levelIndex === uniqueTpLevels.length - 1 ? 1.3 : 1;
                    positionContext.beginPath();
                    positionContext.moveTo(markerX, levelY);
                    positionContext.lineTo(endX, levelY);
                    positionContext.stroke();
                    positionContext.fillStyle = "#38d996";
                    positionContext.textAlign = "right";
                    positionContext.fillText(
                        `TP${levelIndex + 1} ${levelPrice.toFixed(2)}`,
                        endX - 3,
                        levelY - 4,
                    );
                });
            }

            if (position.closed) {
                const boxLeft = markerX;
                const boxRight = endX;
                const boxWidth = Math.max(0, boxRight - boxLeft);
                const reachedLevels = Array.isArray(position.tpLevels)
                    ? position.tpLevels
                    : [position.tp1, position.tp2, position.tp3, position.tp4]
                        .filter((value) => Number.isFinite(value));
                const reachedTp = [...new Set(reachedLevels.map(Number))]
                    .filter((value) => value > 0)
                    .sort((left, right) => left - right)
                    .at(-1);
                const maxReachedTp = Number.isFinite(reachedTp)
                    ? reachedTp
                    : Number.isFinite(position.maxReachedTp)
                        ? position.maxReachedTp
                        : null;
                let closedLabelY = entryY + 10;

                if (Number.isFinite(maxReachedTp)) {
                    const maxReachedY = priceToY(maxReachedTp);
                    const greenTop = Math.min(entryY, maxReachedY);
                    const greenHeight = Math.max(1, Math.abs(entryY - maxReachedY));
                    positionContext.fillStyle = "rgba(56, 217, 150, 0.12)";
                    positionContext.fillRect(boxLeft, greenTop, boxWidth, greenHeight);
                    positionContext.strokeStyle = "rgba(56, 217, 150, 0.90)";
                    positionContext.lineWidth = 1.1;
                    positionContext.strokeRect(boxLeft, greenTop, boxWidth, greenHeight);
                    closedLabelY = greenTop + 10;
                }

                positionContext.fillStyle = "#ff6874";
                positionContext.textAlign = "center";
                positionContext.font = "800 10px ui-monospace, Consolas, monospace";
                positionContext.fillText(
                    "CLOSED",
                    boxLeft + boxWidth / 2,
                    closedLabelY,
                );
                positionContext.font = "9px ui-monospace, Consolas, monospace";
            }

            if (Number.isFinite(position.stopLoss)) {
                const stopY = priceToY(position.stopLoss);
                const topY = Math.min(entryY, stopY);
                const stopIndex = Number.isFinite(position.stopLossCandleIndex)
                    ? position.stopLossCandleIndex
                    : visibleIndex;
                const stopVisibleIndex = Math.max(start, Math.min(stopIndex, start + candles.length - 1));
                const stopX = indexToX(stopVisibleIndex);
                positionContext.fillStyle = "rgba(255, 104, 116, 0.12)";
                positionContext.fillRect(stopX, topY, endX - stopX, Math.max(1, Math.abs(entryY - stopY)));
                positionContext.strokeStyle = "rgba(255, 104, 116, 0.90)";
                positionContext.lineWidth = 1;
                positionContext.beginPath();
                positionContext.moveTo(stopX, stopY);
                positionContext.lineTo(endX, stopY);
                positionContext.stroke();
                positionContext.fillStyle = "#ff6874";
                positionContext.textAlign = "right";
                positionContext.fillText(
                    `SL ${position.stopLoss.toFixed(2)}`,
                    endX - 3,
                    stopY + 12,
                );
            }
        }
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
        positionRecords = [];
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
                    if (Array.isArray(payload.indicator_history)) {
                        rebuildHistoricalPositions(payload.indicator_history, candles);
                    }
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
                        if (activePosition && positionRecords.length) {
                            positionRecords[positionRecords.length - 1] = {
                                ...positionRecords[positionRecords.length - 1],
                                tp1: Math.max(
                                    positionRecords[positionRecords.length - 1].tp1,
                                    activePosition.tp1,
                                ),
                                tp2: activePosition.tp2,
                                tp3: activePosition.tp3 ?? null,
                                tp4: activePosition.tp4 ?? null,
                                tpLevels: activePosition.tpLevels ?? [],
                                waiting: activePosition.waiting,
                            };
                            drawActivePosition();
                        }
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
    window.addEventListener("paidSignalLayout", (event) => {
        chartLayout = event.detail;
        resizePositionCanvas();
        const allCandles = event.detail.allCandles;
        if (Array.isArray(allCandles) && allCandles.length) {
            const last = allCandles.at(-1);
            const signature = `${allCandles.length}-${last?.[0]}-${last?.[4]}`;
            if (signature !== localPositionSignature) {
                localPositionSignature = signature;
                rebuildLocalPositions(allCandles);
            }
        }
    });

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
