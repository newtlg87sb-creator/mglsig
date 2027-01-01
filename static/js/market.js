/// market
(function () {
    "use strict";

    const input = document.getElementById("market");
    if (!input) return;

    window.ChartControls = window.ChartControls || {};
    window.ChartControls.market = {
        input,
        get value() {
            return input.value;
        }
    };

    input.addEventListener("change", () => {
        window.dispatchEvent(new CustomEvent("chart:market-change", {
            detail: { market: input.value }
        }));
    });
})();


/// ticker
(function () {
    "use strict";

    const input = document.getElementById("symbol");
    const suggestions = document.getElementById("symbol-suggestions");
    const status = document.getElementById("symbols-status");
    if (!input) return;

    const cache = new Map();
    let requestId = 0;
    let controller = null;
    let selectedMarket = window.ChartControls?.market?.value || "spot";

    function normalize() {
        return input.value.trim().toUpperCase();
    }

    function render(symbols) {
        const options = document.createDocumentFragment();
        symbols.forEach(symbol => {
            const option = document.createElement("option");
            option.value = symbol;
            options.append(option);
        });
        suggestions.replaceChildren(options);
        if (status) status.textContent = `${symbols.length.toLocaleString()} хослол`;
    }

    async function load(market) {
        const selectedMarket = market || window.ChartControls?.market?.value || "spot";
        const currentRequest = ++requestId;
        controller?.abort();
        controller = null;

        const cached = cache.get(selectedMarket);
        if (cached) {
            render(cached);
            return;
        }

        if (selectedMarket === "gold") {
            cache.set("gold", ["XAUUSD"]);
            render(["XAUUSD"]);
            return;
        }

        controller = new AbortController();
        if (status) status.textContent = "Хослолын жагсаалт...";

        const isForex = selectedMarket === "forex";
        const localPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname);
        const url = isForex
            ? localPreview
                ? "http://52.65.20.207:5601/api/symbols"
                : "/mt5-api/api/symbols"
            : selectedMarket === "futures"
                ? "https://fapi.binance.com/fapi/v1/exchangeInfo"
                : "https://api.binance.com/api/v3/exchangeInfo";

        try {
            const response = await fetch(url, {
                cache: isForex ? "no-store" : "force-cache",
                signal: controller.signal
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data?.detail || data?.msg ||
                    `Ticker хүсэлт амжилтгүй (HTTP ${response.status}).`);
            }
            if (!Array.isArray(data.symbols)) throw new Error("Биржийн хослолын жагсаалт буруу байна.");

            const symbols = isForex
                ? data.symbols.map(item => typeof item === "string" ? item : item.symbol)
                    .filter(symbol => typeof symbol === "string" && symbol.length > 0)
                    .sort()
                : data.symbols
                    .filter(item => item.status === "TRADING" && item.quoteAsset === "USDT" &&
                        (selectedMarket !== "futures" || item.contractType === "PERPETUAL"))
                    .map(item => item.symbol)
                    .sort();
            if (!symbols.length) throw new Error("Арилжааны хослолын жагсаалт хоосон байна.");
            if (currentRequest !== requestId) return;

            cache.set(selectedMarket, symbols);
            render(symbols);
        } catch (error) {
            if (error.name === "AbortError" || currentRequest !== requestId) return;
            if (status) status.textContent = "Хослолын санал авах боломжгүй";
            console.error("[CHART SYMBOLS ERROR]", error);
        } finally {
            if (currentRequest === requestId) controller = null;
        }
    }

    window.ChartControls = window.ChartControls || {};
    window.ChartControls.ticker = {
        input,
        suggestions,
        status,
        get value() {
            return normalize();
        },
        set value(value) {
            input.value = String(value).trim().toUpperCase();
        },
        setSelectedMarket(market) {
            selectedMarket = market;
        },
        load
    };

    input.addEventListener("change", () => {
        input.value = normalize();
        window.dispatchEvent(new CustomEvent("chart:ticker-change", {
            detail: { ticker: input.value }
        }));
    });
    input.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            input.value = normalize();
            window.dispatchEvent(new CustomEvent("chart:ticker-change", {
                detail: { ticker: input.value }
            }));
        }
    });

    window.addEventListener("chart:market-change", event => {
        const market = event.detail.market;
        if (market !== selectedMarket) {
            if (market === "forex") {
                input.value = "GOLD";
            } else if (market === "gold") {
                input.value = "XAUUSD";
            } else if (selectedMarket === "forex" || selectedMarket === "gold") {
                input.value = "BTCUSDT";
            }
            selectedMarket = market;
        }
        load(market);
    });
})();


/// interval 
(function () {
    "use strict";

    const input = document.getElementById("interval");
    if (!input) return;

    window.ChartControls = window.ChartControls || {};
    window.ChartControls.interval = {
        input,
        get value() {
            return input.value;
        }
    };

    input.addEventListener("change", () => {
        window.dispatchEvent(new CustomEvent("chart:interval-change", {
            detail: { interval: input.value }
        }));
    });
})();


/// vp
(function () {
    "use strict";

    let enabled = false;
    let selection = null;
    let dragSelection = null;
    let candles = [];
    let statusElement = null;
    let interval = "1m";
    let formatTime = String;
    let dragAnchor = null;

    function calculate(selected, sourceCandles = candles) {
        if (!selected || !sourceCandles.length) return null;
        const selectedCandles = sourceCandles.filter(candle =>
            candle[0] >= selected.startTime && candle[0] <= selected.endTime
        );
        if (!selectedCandles.length) return null;

        const binCount = 32;
        let minPrice = Math.min(...selectedCandles.map(candle => candle[3]));
        let maxPrice = Math.max(...selectedCandles.map(candle => candle[2]));
        if (minPrice === maxPrice) {
            const padding = Math.max(Math.abs(minPrice) * 0.000001, 0.00000001);
            minPrice -= padding;
            maxPrice += padding;
        }

        const binSize = (maxPrice - minPrice) / binCount;
        const bins = new Array(binCount).fill(0);
        selectedCandles.forEach(candle => {
            const volume = Math.max(0, candle[5]);
            if (!Number.isFinite(volume) || volume === 0) return;
            const low = candle[3];
            const high = candle[2];
            if (high <= low) {
                const index = Math.min(binCount - 1, Math.max(0, Math.floor((low - minPrice) / binSize)));
                bins[index] += volume;
                return;
            }
            const firstBin = Math.max(0, Math.floor((low - minPrice) / binSize));
            const lastBin = Math.min(binCount - 1, Math.floor((high - minPrice) / binSize));
            for (let index = firstBin; index <= lastBin; index++) {
                const binLow = minPrice + index * binSize;
                const binHigh = binLow + binSize;
                const overlap = Math.max(0, Math.min(high, binHigh) - Math.max(low, binLow));
                bins[index] += volume * overlap / (high - low);
            }
        });
        const maxVolume = Math.max(...bins);
        return { bins, candleCount: selectedCandles.length, minPrice, maxPrice, pocIndex: bins.indexOf(maxVolume) };
    }

    function updateStatus() {
        if (!statusElement) return;
        if (!enabled) {
            statusElement.textContent = "";
            return;
        }
        if (!selection) {
            statusElement.textContent = "VP · Эхлэлээс төгсгөл хүртэл чирнэ үү";
            return;
        }
        const profile = calculate(selection);
        statusElement.textContent = profile
            ? `VP · ${profile.candleCount} лаа · ${formatTime(selection.startTime)} → ${formatTime(selection.endTime)} · ойролцоо`
            : "VP · Сонгосон хүрээнд лаа алга";
    }

    function drawSelection(ctx, selected, plotLeft, plotTop, plotWidth, mainHeight, barWidth) {
        if (!selected) return;
        const selectedIndices = [];
        candles.forEach((candle, index) => {
            if (candle[0] >= selected.startTime && candle[0] <= selected.endTime) selectedIndices.push(index);
        });
        if (!selectedIndices.length) return;
        const visibleLeft = Math.max(plotLeft, plotLeft + selectedIndices[0] * barWidth);
        const visibleRight = Math.min(plotLeft + plotWidth, plotLeft + (selectedIndices[selectedIndices.length - 1] + 1) * barWidth);
        if (visibleRight <= visibleLeft) return;
        ctx.save();
        ctx.fillStyle = window.getSiteAccentRgba(.08);
        ctx.fillRect(visibleLeft, plotTop, visibleRight - visibleLeft, mainHeight);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = window.getSiteAccentRgba(.65);
        [visibleLeft, visibleRight].forEach(x => {
            ctx.beginPath();
            ctx.moveTo(x, plotTop);
            ctx.lineTo(x, plotTop + mainHeight);
            ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.restore();
    }

    function drawProfile(ctx, profile, priceToY, plotLeft, plotTop, plotWidth, mainHeight) {
        const maxVolume = Math.max(...profile.bins);
        if (!maxVolume) return;
        const binSize = (profile.maxPrice - profile.minPrice) / profile.bins.length;
        const maxBarWidth = Math.min(150, plotWidth * 0.32);
        const right = plotLeft + plotWidth;
        ctx.save();
        ctx.beginPath();
        ctx.rect(plotLeft, plotTop, plotWidth, mainHeight);
        ctx.clip();
        profile.bins.forEach((volume, index) => {
            if (!volume) return;
            const binLow = profile.minPrice + index * binSize;
            const binHigh = binLow + binSize;
            const top = Math.max(plotTop, priceToY(binHigh));
            const bottom = Math.min(plotTop + mainHeight, priceToY(binLow));
            if (bottom <= top) return;
            const width = maxBarWidth * volume / maxVolume;
            ctx.fillStyle = index === profile.pocIndex
                ? window.getSiteAccentRgba(.78)
                : "rgba(90, 160, 195, .38)";
            ctx.fillRect(right - width, top, width, Math.max(1, bottom - top - 0.5));
        });
        const pocPrice = profile.minPrice + (profile.pocIndex + 0.5) * binSize;
        const pocY = priceToY(pocPrice);
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "rgba(255, 213, 128, .9)";
        ctx.beginPath();
        ctx.moveTo(Math.max(plotLeft, right - maxBarWidth), pocY);
        ctx.lineTo(right, pocY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
    }

    function configure(options) {
        statusElement = options.statusElement;
        formatTime = options.formatTime;
        interval = options.getInterval();
        const input = document.getElementById("showVolumeProfile");
        if (input) {
            input.addEventListener("change", () => {
                enabled = input.checked;
                if (!enabled) selection = null;
                dragSelection = null;
                dragAnchor = null;
                updateStatus();
                options.onChange();
            });
        }
    }

    window.ChartIndicators = window.ChartIndicators || {};
    window.ChartIndicators.vp = {
        configure,
        updateCandles(value) { candles = value || []; },
        updateInterval(value) { interval = value; },
        isEnabled() { return enabled; },
        getSelection() { return selection; },
        getDragSelection() { return dragSelection; },
        calculate,
        updateStatus,
        drawSelection,
        drawProfile,
        begin(layout, candleTime) {
            dragAnchor = candleTime;
            dragSelection = { startTime: candleTime, endTime: candleTime };
            selection = dragSelection;
            updateStatus();
        },
        move(layout, candleTime) {
            if (!dragSelection || dragAnchor === null) return;
            dragSelection = {
                startTime: Math.min(dragAnchor, candleTime),
                endTime: Math.max(dragAnchor, candleTime)
            };
            selection = dragSelection;
            updateStatus();
        },
        end() { dragSelection = null; dragAnchor = null; },
        clear() { selection = null; dragSelection = null; dragAnchor = null; updateStatus(); }
    };
})();


/// ema
(function () {
    "use strict";
    function calculate(closes, period) {
        if (!closes.length) return [];
        const multiplier = 2 / (period + 1);
        const result = [closes[0]];
        for (let i = 1; i < closes.length; i++) result.push(closes[i] * multiplier + result[i - 1] * (1 - multiplier));
        return result;
    }
    function draw(ctx, values, color, { start, candles, plotLeft, plotWidth, barWidth, priceToY }) {
        ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.beginPath();
        let drawing = false;
        values.slice(start, start + candles.length).forEach((value, i) => {
            if (!Number.isFinite(value)) { drawing = false; return; }
            const x = plotLeft + (i + 0.5) * barWidth;
            const y = priceToY(value);
            if (drawing) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            drawing = true;
        });
        ctx.stroke();
    }
    window.ChartIndicators = window.ChartIndicators || {};
    window.ChartIndicators.ema = { calculate, draw };
})();


/// ma
(function () {
    "use strict";
    function calculate(closes, period) {
        const result = new Array(closes.length).fill(null);
        let sum = 0;
        for (let i = 0; i < closes.length; i++) {
            sum += closes[i];
            if (i >= period) sum -= closes[i - period];
            if (i >= period - 1) result[i] = sum / period;
        }
        return result;
    }
    function draw(ctx, values, color, options) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        let drawing = false;
        values.slice(options.start, options.start + options.candles.length).forEach((value, i) => {
            if (!Number.isFinite(value)) {
                drawing = false;
                return;
            }
            const x = options.plotLeft + (i + 0.5) * options.barWidth;
            const y = options.priceToY(value);
            if (drawing) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
            drawing = true;
        });
        ctx.stroke();
    }
    window.ChartIndicators = window.ChartIndicators || {};
    window.ChartIndicators.ma = { calculate, draw };
})();


/// color
(function () {
    "use strict";

    const palettes = [
        ["#26c98b", "#f05d68"],
        ["#38bdf8", "#fb7185"],
        ["#f0b90b", "#a78bfa"],
        ["#2dd4bf", "#fb923c"],
        ["#a3e635", "#ec4899"],
        ["#22d3ee", "#ef4444"]
    ];
    const lightPalettes = [
        ["#12845f", "#d8434f"],
        ["#0284c7", "#db2777"],
        ["#a16207", "#6d28d9"],
        ["#0f766e", "#c2410c"],
        ["#4d7c0f", "#be185d"],
        ["#0e7490", "#dc2626"]
    ];

    let paletteIndex = 0;

    function get(rising) {
        const palette = document.body.dataset.chartWall === "light"
            ? lightPalettes[paletteIndex]
            : palettes[paletteIndex];
        return palette[rising ? 0 : 1];
    }

    function randomize() {
        let nextIndex;
        do {
            nextIndex = Math.floor(Math.random() * palettes.length);
        } while (palettes.length > 1 && nextIndex === paletteIndex);
        paletteIndex = nextIndex;
        window.dispatchEvent(new CustomEvent("candleColorsChanged"));
    }

    const button = document.getElementById("toggle-candle-color");
    button?.addEventListener("click", randomize);

    window.ChartCandleColors = { get, randomize };
})();


/// Binance top movers
(function () {
    "use strict";

    const button = document.getElementById("toggle-market-movers");
    const panel = document.getElementById("market-movers");
    const status = document.getElementById("market-movers-status");
    const gainers = document.getElementById("market-gainers");
    const losers = document.getElementById("market-losers");
    const marketInput = document.getElementById("market");
    const symbolInput = document.getElementById("symbol");
    if (!button || !panel || !status || !gainers || !losers) return;

    let selectedMarket = marketInput?.value === "futures" ? "futures" : "spot";
    let requestId = 0;
    const topGainerCache = new Map();

    function setTab(market) {
        selectedMarket = market;
        panel.querySelectorAll("[data-market]").forEach(tab => {
            tab.setAttribute("aria-selected", String(tab.dataset.market === market));
        });
    }

    function formatPercent(value) {
        const number = Number(value);
        return Number.isFinite(number)
            ? `${number >= 0 ? "+" : ""}${number.toFixed(2)}%`
            : "—";
    }

    function renderRows(target, rows, direction) {
        target.replaceChildren();
        for (const item of rows) {
            const row = document.createElement("button");
            row.type = "button";
            row.className = "market-mover";
            row.dataset.direction = direction;
            row.title = `${item.symbol} график нээх`;

            const symbol = document.createElement("span");
            symbol.textContent = item.symbol;
            const change = document.createElement("strong");
            change.textContent = formatPercent(item.priceChangePercent);

            row.append(symbol, change);
            row.addEventListener("click", () => {
                if (marketInput) {
                    marketInput.value = selectedMarket;
                    window.dispatchEvent(new CustomEvent("chart:market-change", {
                        detail: { market: selectedMarket, preserveTicker: true }
                    }));
                }
                if (symbolInput) {
                    symbolInput.value = item.symbol;
                    window.dispatchEvent(new CustomEvent("chart:ticker-change", {
                        detail: { ticker: item.symbol }
                    }));
                }
                panel.hidden = true;
                button.setAttribute("aria-expanded", "false");
            });
            target.append(row);
        }
    }

    async function loadTopMovers() {
        const currentRequest = ++requestId;
        status.dataset.error = "false";
        status.textContent = "Ачаалж байна...";
        gainers.replaceChildren();
        losers.replaceChildren();

        const url = selectedMarket === "futures"
            ? "https://fapi.binance.com/fapi/v1/ticker/24hr"
            : "https://api.binance.com/api/v3/ticker/24hr";

        try {
            const response = await fetch(url, { cache: "no-store" });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            if (!Array.isArray(data)) throw new Error("Ticker мэдээлэл буруу байна.");
            if (currentRequest !== requestId) return;

            const rows = data
                .filter(item => typeof item.symbol === "string" &&
                    item.symbol.endsWith("USDT") &&
                    Number.isFinite(Number(item.priceChangePercent)))
                .sort((a, b) =>
                    Number(b.priceChangePercent) - Number(a.priceChangePercent));

            topGainerCache.set(selectedMarket, rows[0]?.symbol || null);

            renderRows(gainers, rows.slice(0, 5), "gain");
            renderRows(losers, [...rows].sort((a, b) =>
                Number(a.priceChangePercent) - Number(b.priceChangePercent)).slice(0, 5), "loss");
            status.textContent = `${selectedMarket === "futures" ? "Futures" : "Spot"} · 24 цагийн үнэлгээ`;
        } catch (error) {
            if (currentRequest !== requestId) return;
            status.dataset.error = "true";
            status.textContent = "Binance мэдээлэл авах боломжгүй.";
            console.error("[BINANCE TOP MOVERS]", error);
        }
    }

    button.addEventListener("click", () => {
        const willOpen = panel.hidden;
        panel.hidden = !willOpen;
        button.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) {
            setTab(selectedMarket);
            loadTopMovers();
        }
    });

    panel.querySelectorAll("[data-market]").forEach(tab => {
        tab.addEventListener("click", () => {
            setTab(tab.dataset.market);
            loadTopMovers();
        });
    });

    document.addEventListener("click", event => {
        if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) {
            panel.hidden = true;
            button.setAttribute("aria-expanded", "false");
        }
    });

    async function getTopGainer(market) {
        if (topGainerCache.has(market)) return topGainerCache.get(market);

        const url = market === "futures"
            ? "https://fapi.binance.com/fapi/v1/ticker/24hr"
            : "https://api.binance.com/api/v3/ticker/24hr";

        try {
            const response = await fetch(url, { cache: "no-store" });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            if (!Array.isArray(data)) throw new Error("Ticker мэдээлэл буруу байна.");
            const topGainer = data
                .filter(item => typeof item.symbol === "string" &&
                    item.symbol.endsWith("USDT") &&
                    Number.isFinite(Number(item.priceChangePercent)))
                .sort((a, b) =>
                    Number(b.priceChangePercent) - Number(a.priceChangePercent))[0]?.symbol || null;
            topGainerCache.set(market, topGainer);
            return topGainer;
        } catch (error) {
            console.error("[BINANCE TOP GAINER]", error);
            return null;
        }
    }

    window.ChartTopMovers = { load: loadTopMovers, getTopGainer };
})();


/// macd
(function () {
    "use strict";
    function ema(values, period) {
        if (!values.length) return [];
        const multiplier = 2 / (period + 1);
        const result = [values[0]];
        for (let i = 1; i < values.length; i++) result.push(values[i] * multiplier + result[i - 1] * (1 - multiplier));
        return result;
    }
    function calculate(closes, periods) {
        const fast = ema(closes, periods.fast);
        const slow = ema(closes, periods.slow);
        const macd = fast.map((value, i) => value - slow[i]);
        const signal = ema(macd, periods.signal);
        return { macd, signal, histogram: macd.map((value, i) => value - signal[i]) };
    }
    function draw(ctx, data, periods, { start, candles, plotLeft, plotWidth, top, height, barWidth, hoverIndex }) {
        const lightWall = document.body.dataset.chartWall === "light";
        const macd = data.macd.slice(start, start + candles.length);
        const signal = data.signal.slice(start, start + candles.length);
        const histogram = data.histogram.slice(start, start + candles.length);
        const values = [...macd, ...signal, ...histogram, 0];
        let min = Math.min(...values);
        let max = Math.max(...values);
        if (max === min) { min += 1; max -= 1; }
        const innerTop = top + 16;
        const innerHeight = Math.max(1, height - 20);
        const valueToY = value => innerTop + (max - value) / (max - min) * innerHeight;
        const zeroY = valueToY(0);
        ctx.strokeStyle = lightWall ? "#cbd5e1" : "#26303d";
        ctx.beginPath(); ctx.moveTo(plotLeft, top); ctx.lineTo(plotLeft + plotWidth, top); ctx.stroke();
        ctx.fillStyle = lightWall ? "#475569" : "#7e8da0"; ctx.font = "10px Inter, Arial, sans-serif";
        ctx.textAlign = "left"; ctx.textBaseline = "top";
        ctx.fillText(`MACD (${periods.fast}, ${periods.slow}, ${periods.signal})`, plotLeft + 5, top + 3);
        ctx.beginPath(); ctx.moveTo(plotLeft, zeroY); ctx.lineTo(plotLeft + plotWidth, zeroY); ctx.stroke();
        histogram.forEach((value, i) => {
            const x = plotLeft + (i + 0.5) * barWidth;
            ctx.fillStyle = value >= 0 ? "rgba(38, 201, 139, .72)" : "rgba(240, 93, 104, .72)";
            ctx.fillRect(x - Math.max(1, barWidth * 0.32), Math.min(zeroY, valueToY(value)),
                Math.max(1, barWidth * 0.64), Math.max(1, Math.abs(valueToY(value) - zeroY)));
        });
        [[macd, "#40b8f5"], [signal, "#f5a64a"]].forEach(([series, color]) => {
            ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.beginPath();
            series.forEach((value, i) => {
                const x = plotLeft + (i + 0.5) * barWidth;
                const y = valueToY(value);
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            });
            ctx.stroke();
        });
        if (hoverIndex !== null) {
            const i = hoverIndex - start;
            if (i >= 0 && i < macd.length) {
                ctx.fillStyle = "#40b8f5";
                ctx.fillText(`MACD ${macd[i].toFixed(6)}   Signal ${signal[i].toFixed(6)}`, plotLeft + 130, top + 3);
            }
        }
    }
    window.ChartIndicators = window.ChartIndicators || {};
    window.ChartIndicators.macd = { calculate, draw };
})();


/// rsi 
(function () {
    "use strict";

    function calculate(closes, period) {
        if (!closes.length) return [];
        const win = Math.max(1, Number(period) || 14);
        if (closes.length <= win) return new Array(closes.length).fill(NaN);

        const result = new Array(closes.length).fill(NaN);
        let avgGain = 0;
        let avgLoss = 0;

        for (let i = 1; i <= win; i++) {
            const change = closes[i] - closes[i - 1];
            avgGain += change > 0 ? change : 0;
            avgLoss += change < 0 ? -change : 0;
        }
        avgGain /= win;
        avgLoss /= win;

        result[win] = avgLoss === 0
            ? 100
            : 100 - (100 / (1 + avgGain / avgLoss));

        for (let i = win + 1; i < closes.length; i++) {
            const change = closes[i] - closes[i - 1];
            avgGain = (avgGain * (win - 1) + (change > 0 ? change : 0)) / win;
            avgLoss = (avgLoss * (win - 1) + (change < 0 ? -change : 0)) / win;
            result[i] = avgLoss === 0
                ? 100
                : 100 - (100 / (1 + avgGain / avgLoss));
        }
        return result;
    }

    function draw(ctx, values, period, { start, candles, plotLeft, plotWidth, top, height, barWidth, hoverIndex }) {
        const lightWall = document.body.dataset.chartWall === "light";
        const innerHeight = Math.max(1, height * 0.80);
        const innerTop = top + (height - innerHeight) / 2;
        const valueToY = value => innerTop + (100 - value) / 100 * innerHeight;

        ctx.strokeStyle = lightWall ? "#cbd5e1" : "#26303d";
        ctx.beginPath();
        ctx.moveTo(plotLeft, top);
        ctx.lineTo(plotLeft + plotWidth, top);
        ctx.stroke();

        ctx.fillStyle = lightWall ? "#475569" : "#7e8da0";
        ctx.font = "10px Inter, Arial, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(`RSI (${period})`, plotLeft + 5, top + 3);

        ctx.setLineDash([3, 3]);
        [70, 50, 30].forEach(value => {
            const y = valueToY(value);
            ctx.strokeStyle = value === 50
                ? lightWall ? "#cbd5e1" : "#26303d"
                : lightWall ? "rgba(100, 116, 139, .32)" : "rgba(214, 225, 238, .28)";
            ctx.beginPath();
            ctx.moveTo(plotLeft, y);
            ctx.lineTo(plotLeft + plotWidth, y);
            ctx.stroke();
        });
        ctx.setLineDash([]);

        ctx.fillStyle = lightWall ? "#64748b" : "#8795a7";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        [100, 70, 50, 30, 0].forEach(value => {
            ctx.fillText(String(value), plotLeft + plotWidth - 4, valueToY(value));
        });

        const visibleValues = values.slice(start, start + candles.length);
        ctx.strokeStyle = "#b679e5";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        let drawing = false;
        visibleValues.forEach((value, i) => {
            if (!Number.isFinite(value)) {
                drawing = false;
                return;
            }
            const x = plotLeft + (i + 0.5) * barWidth;
            const y = valueToY(Math.max(0, Math.min(100, value)));
            if (drawing) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
            drawing = true;
        });
        ctx.stroke();

        if (hoverIndex !== null) {
            const i = hoverIndex - start;
            if (i >= 0 && i < visibleValues.length && Number.isFinite(visibleValues[i])) {
                ctx.fillStyle = "#b679e5";
                ctx.textAlign = "left";
                ctx.textBaseline = "top";
                ctx.fillText(`RSI ${visibleValues[i].toFixed(2)}`, plotLeft + 130, top + 3);
            }
        }
    }

    window.ChartIndicators = window.ChartIndicators || {};
    window.ChartIndicators.rsi = { calculate, draw };
})();
