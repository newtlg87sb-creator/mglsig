(() => {
    "use strict";

    const translations = {
        mn: {
            "gold-kicker": "CROSS-MARKET MONITOR",
            "gold-title": "Алт ба PAXG-ийн харьцуулалт",
            "gold-description": "XAUUSDT Futures болон PAXGUSDT Spot-ийн үнэ, зөрүүг нэг дэлгэцээс хянаарай.",
            "gold-interval-label": "Хугацаа",
            "gold-timezone-label": "Цагийн бүс",
            "gold-market-name": "Алтны фьючерс",
            "paxg-market-name": "PAXG токен",
            "gold-last-update": "Сүүлд шинэчлэгдсэн",
            "spread-name": "Үнийн зөрүү",
            "spread-reference": "PAXG − алтны фьючерс",
            "spread-note": "Алттай харьцуулсан зөрүү",
            "gold-chart-title": "Хосолсон үнийн график",
            "gold-chart-description": "Хоёр зах зээл нэг цагийн тэнхлэгээр харагдана.",
            "gold-chart-empty": "Зах зээлийн өгөгдөл хүлээж байна...",
            "gold-feed-note": "Өгөгдлийг биржийн live урсгалаас авна.",
            "gold-chart-loading": "Зах зээлийн түүхэн өгөгдөл татаж байна...",
            "gold-no-data": "Энэ урсгалын өгөгдөл одоогоор алга.",
            "feed-connecting": "Холбогдож байна",
            "feed-waiting": "Tick хүлээж байна",
            "feed-live": "LIVE",
            "feed-delayed": "Саатсан",
            "feed-reconnecting": "Дахин холбогдож байна",
            "feed-unavailable": "Өгөгдөл алга",
            "feed-rest": "REST хяналт",
            "status-connecting": "Зах зээлийн урсгалуудтай холбогдож байна...",
            "status-live": "Хоёр зах зээл live шинэчлэгдэж байна",
            "status-partial": "Нэг зах зээлийн урсгал саатсан",
            "status-fallback": "Live урсгал саатсан · REST үнийн нөөц шалгалт идэвхтэй",
            "status-error": "Зах зээлийн өгөгдөл татаж чадсангүй",
            "status-refresh": "Өгөгдлийг шинэчилж байна...",
            "axis-gold": "АЛТ · FUTURES",
            "axis-paxg": "PAXG · SPOT",
            "tooltip-time": "Цаг"
        },
        en: {
            "gold-kicker": "CROSS-MARKET MONITOR",
            "gold-title": "Gold and PAXG comparison",
            "gold-description": "Track XAUUSDT Futures and PAXGUSDT Spot prices and their spread in one view.",
            "gold-interval-label": "Interval",
            "gold-timezone-label": "Time zone",
            "gold-market-name": "Gold futures",
            "paxg-market-name": "PAXG token",
            "gold-last-update": "Last update",
            "spread-name": "Price spread",
            "spread-reference": "PAXG − gold futures",
            "spread-note": "Difference relative to gold",
            "gold-chart-title": "Linked price chart",
            "gold-chart-description": "Both markets share the same time axis.",
            "gold-chart-empty": "Waiting for market data...",
            "gold-feed-note": "Data is streamed directly from the exchanges.",
            "gold-chart-loading": "Loading market history...",
            "gold-no-data": "No data is currently available for this feed.",
            "feed-connecting": "Connecting",
            "feed-waiting": "Waiting for tick",
            "feed-live": "LIVE",
            "feed-delayed": "Delayed",
            "feed-reconnecting": "Reconnecting",
            "feed-unavailable": "Unavailable",
            "feed-rest": "REST check",
            "status-connecting": "Connecting to market feeds...",
            "status-live": "Both markets are updating live",
            "status-partial": "One market feed is delayed",
            "status-fallback": "Live feed delayed · REST price fallback active",
            "status-error": "Could not load market data",
            "status-refresh": "Refreshing market data...",
            "axis-gold": "GOLD · FUTURES",
            "axis-paxg": "PAXG · SPOT",
            "tooltip-time": "Time"
        }
    };

    window.translations = window.translations || { mn: {}, en: {} };
    Object.keys(translations).forEach(language => {
        window.translations[language] = {
            ...window.translations[language],
            ...translations[language]
        };
    });

    const HISTORY_LIMIT = 180;
    const DISPLAY_LIMIT = 90;
    const LIVE_DELAY_SECONDS = 15;
    const PRICE_POLL_MS = 5000;
    const FEEDS = {
        gold: {
            symbol: "XAUUSDT",
            historyUrl: "https://fapi.binance.com/fapi/v1/klines",
            tickerUrl: "https://fapi.binance.com/fapi/v1/ticker/price",
            websocketUrl: "wss://fstream.binance.com/ws"
        },
        paxg: {
            symbol: "PAXGUSDT",
            historyUrl: "https://api.binance.com/api/v3/klines",
            tickerUrl: "https://api.binance.com/api/v3/ticker/price",
            websocketUrl: "wss://stream.binance.com:9443/ws"
        }
    };

    const canvas = document.getElementById("dualChart");
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const elements = {
        interval: document.getElementById("interval"),
        timezone: document.getElementById("timezone"),
        reload: document.getElementById("reload"),
        goldPrice: document.getElementById("price-xau"),
        paxgPrice: document.getElementById("price-paxg"),
        spreadValue: document.getElementById("spread-value"),
        spreadPercent: document.getElementById("spread-percent"),
        goldStatus: document.getElementById("xau-feed-status"),
        paxgStatus: document.getElementById("paxg-feed-status"),
        goldTime: document.getElementById("xau-feed-time"),
        paxgTime: document.getElementById("paxg-feed-time"),
        status: document.getElementById("status"),
        lastUpdate: document.getElementById("last-update"),
        chartEmpty: document.getElementById("chart-empty")
    };

    const state = {
        interval: elements.interval.value,
        timezone: elements.timezone.value,
        candles: { gold: [], paxg: [] },
        feeds: {
            gold: {
                socket: null, retryTimer: null, lastMessageAt: null, lastPollAt: null,
                exchangeTime: null, historyError: null, quoteError: null, quoteRequestInFlight: null
            },
            paxg: {
                socket: null, retryTimer: null, lastMessageAt: null, lastPollAt: null,
                exchangeTime: null, historyError: null, quoteError: null, quoteRequestInFlight: null
            }
        },
        prices: { gold: null, paxg: null },
        lastPrices: { gold: null, paxg: null },
        requestId: 0,
        abortController: null,
        quotePollTimer: null,
        statusTimer: null,
        resizeObserver: null,
        layout: null,
        hoverIndex: null
    };

    function currentLanguage() {
        return localStorage.getItem("lang") || "mn";
    }

    function text(key) {
        const language = currentLanguage();
        return window.translations[language]?.[key] || translations.mn[key] || key;
    }

    function formatPrice(value) {
        return new Intl.NumberFormat("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(value);
    }

    function formatTime(timestamp, includeDate, includeSeconds = true) {
        if (!Number.isFinite(timestamp)) return "—";
        const options = {
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
            timeZone: state.timezone
        };
        if (includeSeconds) options.second = "2-digit";
        if (includeDate) {
            options.month = "2-digit";
            options.day = "2-digit";
        }
        const locale = currentLanguage() === "mn" ? "mn-MN" : "en-GB";
        return new Intl.DateTimeFormat(locale, options).format(new Date(timestamp));
    }

    function updatePriceElement(element, key, value) {
        if (!element || !Number.isFinite(value)) return;
        const previous = state.lastPrices[key];
        element.textContent = `$${formatPrice(value)}`;
        if (Number.isFinite(previous) && value !== previous) {
            element.dataset.direction = value > previous ? "up" : "down";
        }
        state.lastPrices[key] = value;
    }

    function updateQuotes() {
        const goldCandles = state.candles.gold;
        const paxgCandles = state.candles.paxg;
        const latestGold = state.prices.gold ?? goldCandles[goldCandles.length - 1]?.close;
        const latestPaxg = state.prices.paxg ?? paxgCandles[paxgCandles.length - 1]?.close;

        if (Number.isFinite(latestGold)) updatePriceElement(elements.goldPrice, "gold", latestGold);
        if (Number.isFinite(latestPaxg)) updatePriceElement(elements.paxgPrice, "paxg", latestPaxg);

        if (Number.isFinite(latestGold) && Number.isFinite(latestPaxg)) {
            const spread = latestPaxg - latestGold;
            const spreadPercent = (spread / latestGold) * 100;
            const stateName = spread > 0 ? "positive" : spread < 0 ? "negative" : "neutral";
            elements.spreadValue.textContent = `${spread > 0 ? "+" : spread < 0 ? "−" : ""}$${formatPrice(Math.abs(spread))}`;
            elements.spreadPercent.textContent = `${spread > 0 ? "+" : spread < 0 ? "−" : ""}${Math.abs(spreadPercent).toFixed(2)}%`;
            elements.spreadValue.dataset.state = stateName;
            elements.spreadPercent.dataset.state = stateName;
        } else {
            elements.spreadValue.textContent = "—";
            elements.spreadPercent.textContent = "—";
            delete elements.spreadValue.dataset.state;
            delete elements.spreadPercent.dataset.state;
        }

        elements.goldTime.textContent = state.feeds.gold.exchangeTime
            ? formatTime(state.feeds.gold.exchangeTime)
            : "—";
        elements.paxgTime.textContent = state.feeds.paxg.exchangeTime
            ? formatTime(state.feeds.paxg.exchangeTime)
            : "—";
    }

    function updateCandleSeries(key, candle) {
        const candles = state.candles[key];
        const last = candles[candles.length - 1];

        if (last && last.time === candle.time) {
            candles[candles.length - 1] = candle;
        } else if (!last || candle.time > last.time) {
            candles.push(candle);
        } else {
            const existingIndex = candles.findIndex(item => item.time === candle.time);
            if (existingIndex >= 0) {
                candles[existingIndex] = candle;
            } else {
                const insertIndex = candles.findIndex(item => item.time > candle.time);
                candles.splice(insertIndex < 0 ? candles.length : insertIndex, 0, candle);
            }
        }

        if (candles.length > HISTORY_LIMIT) candles.splice(0, candles.length - HISTORY_LIMIT);
    }

    function parseKline(kline) {
        if (!kline) return null;
        const candle = {
            time: Number(kline.t),
            open: Number(kline.o),
            high: Number(kline.h),
            low: Number(kline.l),
            close: Number(kline.c)
        };
        return Object.values(candle).every(Number.isFinite) ? candle : null;
    }

    function intervalLength() {
        const match = /^(\d+)(m|h|d)$/.exec(state.interval);
        if (!match) return 60_000;
        const amount = Number(match[1]);
        const unit = { m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]];
        return amount * unit;
    }

    function applyPolledPrice(key, price, timestamp) {
        state.prices[key] = price;
        const candles = state.candles[key];
        const latest = candles[candles.length - 1];
        const intervalStart = Math.floor(timestamp / intervalLength()) * intervalLength();
        if (latest && latest.time === intervalStart) {
            updateCandleSeries(key, {
                ...latest,
                high: Math.max(latest.high, price),
                low: Math.min(latest.low, price),
                close: price
            });
        }
    }

    function clearConnections() {
        Object.values(state.feeds).forEach(feed => {
            if (feed.retryTimer) {
                clearTimeout(feed.retryTimer);
                feed.retryTimer = null;
            }
            if (feed.socket) {
                feed.socket.onclose = null;
                feed.socket.close();
                feed.socket = null;
            }
        });
        if (state.quotePollTimer) {
            clearInterval(state.quotePollTimer);
            state.quotePollTimer = null;
        }
    }

    function historyRequestUrl(config) {
        const url = new URL(config.historyUrl);
        url.searchParams.set("symbol", config.symbol);
        url.searchParams.set("interval", state.interval);
        url.searchParams.set("limit", String(HISTORY_LIMIT));
        return url.toString();
    }

    async function fetchHistory(config, signal) {
        const response = await fetch(historyRequestUrl(config), {
            cache: "no-store",
            signal
        });
        if (!response.ok) {
            throw new Error(`${config.symbol} history request failed (${response.status})`);
        }

        const rows = await response.json();
        if (!Array.isArray(rows)) {
            throw new Error(`${config.symbol} history response was not a candle list`);
        }

        const candles = rows.map(row => ({
            time: Number(row[0]),
            open: Number(row[1]),
            high: Number(row[2]),
            low: Number(row[3]),
            close: Number(row[4])
        })).filter(candle => Object.values(candle).every(Number.isFinite));

        if (!candles.length) throw new Error(`${config.symbol} returned no valid candles`);
        return candles;
    }

    async function loadMarketData() {
        const requestId = ++state.requestId;
        clearConnections();
        if (state.abortController) state.abortController.abort();
        state.abortController = new AbortController();
        state.interval = elements.interval.value;
        state.timezone = elements.timezone.value;
        state.candles.gold = [];
        state.candles.paxg = [];
        state.hoverIndex = null;

        Object.values(state.feeds).forEach(feed => {
            feed.lastMessageAt = null;
            feed.lastPollAt = null;
            feed.exchangeTime = null;
            feed.historyError = null;
            feed.quoteError = null;
            feed.quoteRequestInFlight = null;
        });

        elements.reload.disabled = true;
        elements.status.textContent = text("status-refresh");
        elements.status.dataset.state = "partial";
        elements.chartEmpty.hidden = false;
        elements.chartEmpty.textContent = text("gold-chart-loading");
        updateQuotes();
        updateFeedStatuses();
        drawChart();

        const signal = state.abortController.signal;
        const [goldResult, paxgResult] = await Promise.allSettled([
            fetchHistory(FEEDS.gold, signal),
            fetchHistory(FEEDS.paxg, signal)
        ]);
        if (requestId !== state.requestId) return;

        const results = { gold: goldResult, paxg: paxgResult };
        Object.keys(results).forEach(key => {
            const result = results[key];
            if (result.status === "fulfilled") {
                state.candles[key] = result.value;
                state.prices[key] = result.value[result.value.length - 1].close;
                state.feeds[key].exchangeTime = result.value[result.value.length - 1].time;
            } else if (result.reason?.name !== "AbortError") {
                state.feeds[key].historyError = result.reason;
                console.error(`${FEEDS[key].symbol} history unavailable:`, result.reason);
            }
        });

        updateQuotes();
        elements.chartEmpty.hidden = Boolean(state.candles.gold.length || state.candles.paxg.length);
        if (!state.candles.gold.length && !state.candles.paxg.length) {
            elements.chartEmpty.textContent = text("gold-chart-empty");
        }
        drawChart();
        connectFeed("gold", requestId);
        connectFeed("paxg", requestId);
        pollLatestPrices(requestId);
        state.quotePollTimer = setInterval(() => pollLatestPrices(requestId), PRICE_POLL_MS);
        updateFeedStatuses();
        elements.reload.disabled = false;
    }

    function connectFeed(key, requestId) {
        if (requestId !== state.requestId) return;
        const config = FEEDS[key];
        const feed = state.feeds[key];
        const url = `${config.websocketUrl}/${config.symbol.toLowerCase()}@kline_${state.interval}`;
        let socket;

        try {
            socket = new WebSocket(url);
        } catch (error) {
            feed.historyError = error;
            console.error(`${config.symbol} WebSocket could not be created:`, error);
            scheduleReconnect(key, requestId);
            updateFeedStatuses();
            return;
        }

        feed.socket = socket;
        updateFeedStatuses();

        socket.onopen = () => {
            if (requestId !== state.requestId || feed.socket !== socket) return;
            updateFeedStatuses();
        };

        socket.onmessage = event => {
            if (requestId !== state.requestId || feed.socket !== socket) return;
            let packet;
            try {
                packet = JSON.parse(event.data);
            } catch (error) {
                console.error(`${config.symbol} WebSocket returned invalid JSON:`, error);
                return;
            }

            const candle = parseKline(packet.k);
            if (!candle) return;
            updateCandleSeries(key, candle);
            state.prices[key] = candle.close;
            feed.lastMessageAt = Date.now();
            feed.exchangeTime = feed.lastMessageAt;
            feed.historyError = null;
            updateQuotes();
            updateFeedStatuses();
            drawChart();
        };

        socket.onerror = () => {
            if (requestId === state.requestId && feed.socket === socket) updateFeedStatuses();
        };

        socket.onclose = () => {
            if (requestId !== state.requestId || feed.socket !== socket) return;
            feed.socket = null;
            updateFeedStatuses();
            scheduleReconnect(key, requestId);
        };
    }

    function scheduleReconnect(key, requestId) {
        const feed = state.feeds[key];
        if (requestId !== state.requestId || feed.retryTimer) return;
        feed.retryTimer = setTimeout(() => {
            feed.retryTimer = null;
            connectFeed(key, requestId);
        }, 3000);
    }

    async function pollLatestPrices(requestId) {
        await Promise.all(Object.keys(FEEDS).map(async key => {
            const config = FEEDS[key];
            const feed = state.feeds[key];
            if (requestId !== state.requestId || feed.quoteRequestInFlight === requestId) return;
            feed.quoteRequestInFlight = requestId;

            try {
                const url = new URL(config.tickerUrl);
                url.searchParams.set("symbol", config.symbol);
                const response = await fetch(url.toString(), { cache: "no-store" });
                if (!response.ok) {
                    throw new Error(`${config.symbol} price request failed (${response.status})`);
                }
                const quote = await response.json();
                const price = Number(quote.price);
                if (!Number.isFinite(price)) {
                    throw new Error(`${config.symbol} price response was invalid`);
                }
                if (requestId !== state.requestId) return;

                applyPolledPrice(key, price, Date.now());
                feed.lastPollAt = Date.now();
                feed.exchangeTime = feed.lastPollAt;
                feed.quoteError = null;
                updateQuotes();
                updateFeedStatuses();
                drawChart();
            } catch (error) {
                if (requestId !== state.requestId || error.name === "AbortError") return;
                if (!feed.quoteError || feed.quoteError.message !== error.message) {
                    console.error(`${config.symbol} quote polling failed:`, error);
                }
                feed.quoteError = error;
            } finally {
                if (feed.quoteRequestInFlight === requestId) feed.quoteRequestInFlight = null;
            }
        }));
    }

    function feedState(key) {
        const feed = state.feeds[key];
        const socket = feed.socket;
        if (socket?.readyState === WebSocket.OPEN) {
            if (feed.lastMessageAt) {
                const ageSeconds = Math.floor((Date.now() - feed.lastMessageAt) / 1000);
                if (ageSeconds <= LIVE_DELAY_SECONDS) {
                    return { label: text("feed-live"), state: "live" };
                }
                if (feed.lastPollAt && Date.now() - feed.lastPollAt <= PRICE_POLL_MS * 2) {
                    return { label: text("feed-rest"), state: "fallback" };
                }
                return { label: `${text("feed-delayed")} ${ageSeconds}s`, state: "stale" };
            }
            if (feed.lastPollAt && Date.now() - feed.lastPollAt <= PRICE_POLL_MS * 2) {
                return { label: text("feed-rest"), state: "fallback" };
            }
            return { label: text("feed-waiting"), state: "connecting" };
        }
        if (feed.lastPollAt && Date.now() - feed.lastPollAt <= PRICE_POLL_MS * 2) {
            return { label: text("feed-rest"), state: "fallback" };
        }
        if (feed.historyError && !state.candles[key].length && !socket) {
            return { label: text("feed-unavailable"), state: "error" };
        }
        if (feed.quoteError && state.candles[key].length) {
            return { label: text("feed-delayed"), state: "stale" };
        }
        if (socket?.readyState === WebSocket.CONNECTING) {
            return { label: text("feed-connecting"), state: "connecting" };
        }
        return { label: text("feed-reconnecting"), state: "connecting" };
    }

    function updateFeedStatuses() {
        const goldState = feedState("gold");
        const paxgState = feedState("paxg");
        elements.goldStatus.textContent = goldState.label;
        elements.goldStatus.dataset.state = goldState.state;
        elements.paxgStatus.textContent = paxgState.label;
        elements.paxgStatus.dataset.state = paxgState.state;

        const liveCount = [goldState, paxgState].filter(item => item.state === "live").length;
        const fallbackCount = [goldState, paxgState].filter(item => item.state === "fallback").length;
        if (liveCount === 2) {
            elements.status.textContent = text("status-live");
            elements.status.dataset.state = "live";
        } else if (fallbackCount > 0) {
            elements.status.textContent = text("status-fallback");
            elements.status.dataset.state = "partial";
        } else if (liveCount === 1) {
            elements.status.textContent = text("status-partial");
            elements.status.dataset.state = "partial";
        } else if (goldState.state === "error" && paxgState.state === "error") {
            elements.status.textContent = text("status-error");
            elements.status.dataset.state = "error";
        } else {
            elements.status.textContent = text("status-connecting");
            elements.status.dataset.state = "connecting";
        }

        const goldTime = state.feeds.gold.exchangeTime
            ? `XAU ${formatTime(state.feeds.gold.exchangeTime)}`
            : "XAU —";
        const paxgTime = state.feeds.paxg.exchangeTime
            ? `PAXG ${formatTime(state.feeds.paxg.exchangeTime)}`
            : "PAXG —";
        elements.lastUpdate.textContent = `${goldTime} · ${paxgTime} · ${elements.timezone.options[elements.timezone.selectedIndex].text}`;
    }

    function drawChart() {
        const rect = canvas.getBoundingClientRect();
        const width = rect.width;
        const height = rect.height;
        if (!width || !height) return;

        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, width, height);
        context.fillStyle = "#090e14";
        context.fillRect(0, 0, width, height);

        const timeSet = new Set([
            ...state.candles.gold.map(candle => candle.time),
            ...state.candles.paxg.map(candle => candle.time)
        ]);
        const timeline = Array.from(timeSet).sort((a, b) => a - b).slice(-DISPLAY_LIMIT);
        const left = width < 500 ? 12 : 18;
        const right = width < 500 ? 68 : 82;
        const top = 12;
        const bottom = 28;
        const gap = 18;
        const paneHeight = (height - top - bottom - gap) / 2;
        const plotLeft = left;
        const plotRight = Math.max(left + 40, width - right);
        const panes = [
            { key: "gold", top, height: paneHeight },
            { key: "paxg", top: top + paneHeight + gap, height: paneHeight }
        ];

        state.layout = { timeline, plotLeft, plotRight, panes, height };
        context.font = "600 10px Inter, Arial, sans-serif";
        context.textBaseline = "middle";
        context.textAlign = "left";

        panes.forEach((pane, paneIndex) => {
            drawPane(pane, paneIndex === 1, timeline, plotLeft, plotRight);
        });

        if (timeline.length && Number.isInteger(state.hoverIndex)) {
            drawCrosshair(state.layout);
        }
        if (elements.chartEmpty) {
            elements.chartEmpty.hidden = Boolean(state.candles.gold.length || state.candles.paxg.length);
        }
    }

    function drawPane(pane, showTimeAxis, timeline, plotLeft, plotRight) {
        const { key, top, height } = pane;
        const candles = state.candles[key];
        const candleMap = new Map(candles.map(candle => [candle.time, candle]));
        const visibleCandles = timeline.map(time => candleMap.get(time)).filter(Boolean);
        const title = key === "gold" ? text("axis-gold") : text("axis-paxg");
        const accent = key === "gold" ? "#d9b469" : "#58bce8";
        const plotTop = top + 32;
        const plotBottom = top + height - (showTimeAxis ? 22 : 12);
        const plotHeight = Math.max(10, plotBottom - plotTop);
        const plotWidth = plotRight - plotLeft;
        const priceLabelWidth = canvas.clientWidth - plotRight;

        context.textAlign = "left";
        context.fillStyle = accent;
        context.font = "700 10px Inter, Arial, sans-serif";
        context.fillText(title, plotLeft, top + 14);

        if (!visibleCandles.length) {
            context.fillStyle = "#718094";
            context.font = "11px Inter, Arial, sans-serif";
            context.fillText(text("gold-no-data"), plotLeft, plotTop + 18);
            return;
        }

        let minPrice = Math.min(...visibleCandles.map(candle => candle.low));
        let maxPrice = Math.max(...visibleCandles.map(candle => candle.high));
        let priceRange = maxPrice - minPrice;
        if (priceRange === 0) priceRange = Math.max(Math.abs(maxPrice) * 0.001, 1);
        const padding = priceRange * 0.08;
        minPrice -= padding;
        maxPrice += padding;
        priceRange = maxPrice - minPrice;

        const timeIndex = new Map(timeline.map((time, index) => [time, index]));
        const slotWidth = plotWidth / Math.max(timeline.length, 1);

        for (let tick = 0; tick <= 4; tick++) {
            const y = plotTop + (plotHeight / 4) * tick;
            const price = maxPrice - (priceRange / 4) * tick;
            context.beginPath();
            context.setLineDash([2, 4]);
            context.strokeStyle = "rgba(110, 128, 148, .17)";
            context.lineWidth = 1;
            context.moveTo(plotLeft, y);
            context.lineTo(plotRight, y);
            context.stroke();
            context.setLineDash([]);

            context.textAlign = "left";
            context.fillStyle = "#8290a2";
            context.font = "10px 'JetBrains Mono', Consolas, monospace";
            context.fillText(formatPrice(price), plotRight + 8, y);
        }

        for (let tick = 0; tick <= 4; tick++) {
            const index = Math.round((Math.max(timeline.length, 1) - 1) * tick / 4);
            const x = plotLeft + (index + 0.5) * slotWidth;
            context.beginPath();
            context.strokeStyle = "rgba(110, 128, 148, .1)";
            context.moveTo(x, plotTop);
            context.lineTo(x, plotBottom);
            context.stroke();
        }

        visibleCandles.forEach(candle => {
            const index = timeIndex.get(candle.time);
            const centerX = plotLeft + (index + 0.5) * slotWidth;
            const candleWidth = Math.max(1.5, Math.min(12, slotWidth * 0.62));
            const yOpen = plotBottom - ((candle.open - minPrice) / priceRange) * plotHeight;
            const yClose = plotBottom - ((candle.close - minPrice) / priceRange) * plotHeight;
            const yHigh = plotBottom - ((candle.high - minPrice) / priceRange) * plotHeight;
            const yLow = plotBottom - ((candle.low - minPrice) / priceRange) * plotHeight;
            const color = candle.close >= candle.open ? "#26c98b" : "#f05d68";

            context.strokeStyle = color;
            context.fillStyle = color;
            context.lineWidth = Math.max(1, Math.min(1.5, slotWidth / 3));
            context.beginPath();
            context.moveTo(centerX, yHigh);
            context.lineTo(centerX, yLow);
            context.stroke();
            context.fillRect(
                centerX - candleWidth / 2,
                Math.min(yOpen, yClose),
                candleWidth,
                Math.max(1, Math.abs(yClose - yOpen))
            );
        });

        const latest = candles[candles.length - 1];
        if (latest && timeIndex.has(latest.time)) {
            const y = plotBottom - ((latest.close - minPrice) / priceRange) * plotHeight;
            context.beginPath();
            context.setLineDash([4, 4]);
            context.strokeStyle = `${accent}88`;
            context.moveTo(plotLeft, y);
            context.lineTo(plotRight, y);
            context.stroke();
            context.setLineDash([]);
            context.fillStyle = accent;
            context.fillRect(plotRight + 3, y - 9, priceLabelWidth - 7, 18);
            context.fillStyle = "#081018";
            context.textAlign = "left";
            context.font = "700 9px 'JetBrains Mono', Consolas, monospace";
            context.fillText(formatPrice(latest.close), plotRight + 7, y);
        }

        if (showTimeAxis) drawTimeAxis(timeline, plotLeft, plotRight, plotBottom, slotWidth);
    }

    function drawTimeAxis(timeline, plotLeft, plotRight, y, slotWidth) {
        if (!timeline.length) return;
        const span = timeline[timeline.length - 1] - timeline[0];
        const showDate = span >= 24 * 60 * 60 * 1000;
        const axisY = y + 13;
        const ticks = Math.min(5, timeline.length);
        context.fillStyle = "#758397";
        context.font = "9px 'JetBrains Mono', Consolas, monospace";
        context.textBaseline = "middle";

        for (let tick = 0; tick < ticks; tick++) {
            const index = ticks === 1
                ? 0
                : Math.round((timeline.length - 1) * tick / (ticks - 1));
            const x = plotLeft + (index + 0.5) * slotWidth;
            context.textAlign = tick === 0 ? "left" : tick === ticks - 1 ? "right" : "center";
            context.fillText(formatTime(timeline[index], showDate, false), x, axisY);
        }
        context.textAlign = "left";
    }

    function drawCrosshair(layout) {
        const { timeline, plotLeft, plotRight, panes } = layout;
        const index = state.hoverIndex;
        if (index < 0 || index >= timeline.length) return;
        const slotWidth = (plotRight - plotLeft) / timeline.length;
        const x = plotLeft + (index + 0.5) * slotWidth;

        context.beginPath();
        context.setLineDash([3, 4]);
        context.strokeStyle = "rgba(230, 237, 245, .62)";
        context.moveTo(x, panes[0].top + 31);
        context.lineTo(x, panes[1].top + panes[1].height - 10);
        context.stroke();
        context.setLineDash([]);

        const time = timeline[index];
        const gold = state.candles.gold.find(candle => candle.time === time);
        const paxg = state.candles.paxg.find(candle => candle.time === time);
        const lines = [
            `${text("tooltip-time")}: ${formatTime(time, true, false)}`,
            `XAU: ${gold ? formatPrice(gold.close) : "—"}`,
            `PAXG: ${paxg ? formatPrice(paxg.close) : "—"}`
        ];
        const boxWidth = 142;
        const boxHeight = 54;
        const boxX = Math.min(Math.max(plotLeft, x + 8), plotRight - boxWidth);
        const boxY = panes[0].top + 4;
        context.fillStyle = "rgba(14, 21, 30, .96)";
        context.strokeStyle = "#354355";
        context.lineWidth = 1;
        context.fillRect(boxX, boxY, boxWidth, boxHeight);
        context.strokeRect(boxX, boxY, boxWidth, boxHeight);
        context.fillStyle = "#dce4ed";
        context.font = "9px 'JetBrains Mono', Consolas, monospace";
        context.textAlign = "left";
        lines.forEach((line, lineIndex) => context.fillText(line, boxX + 8, boxY + 10 + lineIndex * 16));
    }

    function refreshStatus() {
        updateFeedStatuses();
    }

    elements.interval.addEventListener("change", loadMarketData);
    elements.timezone.addEventListener("change", () => {
        state.timezone = elements.timezone.value;
        updateQuotes();
        updateFeedStatuses();
        drawChart();
    });
    elements.reload.addEventListener("click", loadMarketData);

    canvas.addEventListener("pointermove", event => {
        if (!state.layout?.timeline.length) return;
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const { plotLeft, plotRight, timeline } = state.layout;
        if (x < plotLeft || x > plotRight) {
            state.hoverIndex = null;
        } else {
            const slotWidth = (plotRight - plotLeft) / timeline.length;
            state.hoverIndex = Math.max(0, Math.min(timeline.length - 1, Math.floor((x - plotLeft) / slotWidth)));
        }
        drawChart();
    });
    canvas.addEventListener("pointerleave", () => {
        state.hoverIndex = null;
        drawChart();
    });

    if ("ResizeObserver" in window) {
        state.resizeObserver = new ResizeObserver(drawChart);
        state.resizeObserver.observe(canvas.parentElement);
    } else {
        window.addEventListener("resize", drawChart);
    }

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) loadMarketData();
    });
    window.addEventListener("online", loadMarketData);
    window.addEventListener("pagehide", () => {
        state.requestId++;
        clearConnections();
        if (state.abortController) state.abortController.abort();
        if (state.statusTimer) clearInterval(state.statusTimer);
        if (state.resizeObserver) state.resizeObserver.disconnect();
    });

    const previousChangeLang = window.changeLang;
    window.changeLang = function(language) {
        if (typeof previousChangeLang === "function") previousChangeLang(language);
        updateQuotes();
        updateFeedStatuses();
        drawChart();
    };

    window.changeLang(currentLanguage());
    state.statusTimer = setInterval(refreshStatus, 1000);
    loadMarketData();
})();
