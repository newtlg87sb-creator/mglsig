(() => {
    "use strict";

    const HISTORY_LIMIT = 3000;
    const API_BATCH_LIMIT = 1500;
    const LIVE_POLL_MS = 1000;
    const MIN_VISIBLE = 20;
    const MAX_VISIBLE = 3000;
    const LEFT = 12;
    const RIGHT = 60;
    const TOP = 28;
    const BOTTOM = 30;

    const canvas = document.getElementById("chart");
    if (!canvas) return;
    const chartWallButton = document.getElementById("toggle-chart-wall");
    const chartWallStorageKey = "mgl-vanguard-chart-wall";
    let chartWall = chartWallButton && localStorage.getItem(chartWallStorageKey) === "light"
        ? "light"
        : "dark";
    document.body.dataset.chartWall = chartWall;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const chartControls = window.ChartControls || {};
    const marketInput = chartControls.market?.input || document.getElementById("market") || { value: "spot" };
    const symbolInput = chartControls.ticker?.input || document.getElementById("symbol") || { value: "BTCUSDT", focus() {} };
    const intervalInput = chartControls.interval?.input || document.getElementById("interval") || { value: "1m" };
    const timezoneInput = document.getElementById("chart-timezone");
    const reloadButton = document.getElementById("reload");
    const applyIndicatorsButton = document.getElementById("applyIndicators");
    const chartSettingsPanel = document.getElementById("chart-settings");
    const indicatorSettingsPanel = document.getElementById("indicator-settings");
    const tradeSettingsPanel = document.getElementById("trade-settings");
    const toggleChartSettingsButton = document.getElementById("toggle-chart-settings");
    const toggleIndicatorSettingsButton = document.getElementById("toggle-indicator-settings");
    const toggleTradeSettingsButton = document.getElementById("toggle-trade-settings");
    const statusElement = document.getElementById("status");
    const countdownElement = document.getElementById("candle-countdown");
    const goldMarketStatusElement = document.getElementById("gold-market-status");
    const volumeProfileStatusElement = document.getElementById("volume-profile-status");
    const showMacdInput = document.getElementById("showMACD");
    const showRsiInput = document.getElementById("showRSI");
    const showEma1Input = document.getElementById("showEMA1");
    const showEma2Input = document.getElementById("showEMA2");
    const showMa1Input = document.getElementById("showMA1");
    const showMa2Input = document.getElementById("showMA2");
    const tradeActionButtons = Array.from(document.querySelectorAll(".trade-action"));
    const tradeSideInput = document.getElementById("trade-side");
    const balanceInput = document.getElementById("account-balance");
    const marginInput = document.getElementById("trade-margin");
    const leverageInput = document.getElementById("trade-leverage");
    const tradeSettingsStatus = document.getElementById("trade-settings-status");
    const indicatorInputs = {
        fast: document.getElementById("macdFast"),
        slow: document.getElementById("macdSlow"),
        signal: document.getElementById("macdSignal"),
        rsi: document.getElementById("rsiPeriod"),
        ema1: document.getElementById("emaPeriod1"),
        ema2: document.getElementById("emaPeriod2"),
        ma1: document.getElementById("maPeriod1"),
        ma2: document.getElementById("maPeriod2")
    };
    const ohlcElements = {
        symbol: document.getElementById("ohlc-symbol"),
        open: document.getElementById("ohlc-open"),
        high: document.getElementById("ohlc-high"),
        low: document.getElementById("ohlc-low"),
        close: document.getElementById("ohlc-close")
    };

    const state = {
        candles: [],
        market: marketInput.value,
        symbol: symbolInput.value,
        feedSymbol: marketInput.value === "gold" ? "XAUUSDT" : symbolInput.value,
        interval: intervalInput.value,
        timezone: timezoneInput?.value || "Asia/Ulaanbaatar",
        visible: 100,
        offset: 0,
        priceScale: 1,
        priceShift: 0,
        periods: { fast: 12, slow: 26, signal: 9, rsi: 14, ema1: 20, ema2: 50, ma1: 20, ma2: 50 },
        indicators: { macd: [], signal: [], histogram: [], rsi: [], ema1: [], ema2: [], ma1: [], ma2: [] },
        hover: null,
        drag: null,
        layout: null,
        loading: false,
        requestId: 0,
        controller: null,
    };
    let selectedTradeAction = null;
    let liveRenderScheduled = false;
    const liveStream = {
        socket: null,
        goldTimer: null,
        retryTimer: null,
        retryDelay: 1000,
        generation: 0
    };

    window.addEventListener("beforeunload", () => {
        disconnectLiveStream();
    });

    function bindPanelToggle(button, panel) {
        if (!button || !panel) return;
        button.addEventListener("click", () => {
            const isExpanded = button.getAttribute("aria-expanded") === "true";
            panel.hidden = isExpanded;
            button.setAttribute("aria-expanded", String(!isExpanded));
        });
    }

    bindPanelToggle(toggleChartSettingsButton, chartSettingsPanel);
    bindPanelToggle(toggleIndicatorSettingsButton, indicatorSettingsPanel);
    bindPanelToggle(toggleTradeSettingsButton, tradeSettingsPanel);

    document.addEventListener("pointerdown", (event) => {
        if (!indicatorSettingsPanel || indicatorSettingsPanel.hidden) return;
        if (indicatorSettingsPanel.contains(event.target) || toggleIndicatorSettingsButton?.contains(event.target)) return;
        indicatorSettingsPanel.hidden = true;
        toggleIndicatorSettingsButton?.setAttribute("aria-expanded", "false");
    });

    document.addEventListener("pointerdown", (event) => {
        if (!chartSettingsPanel || chartSettingsPanel.hidden) return;
        if (chartSettingsPanel.contains(event.target) || toggleChartSettingsButton?.contains(event.target)) return;
        chartSettingsPanel.hidden = true;
        toggleChartSettingsButton?.setAttribute("aria-expanded", "false");
    });

    document.addEventListener("pointerdown", (event) => {
        if (!tradeSettingsPanel || tradeSettingsPanel.hidden) return;
        if (tradeSettingsPanel.contains(event.target) || toggleTradeSettingsButton?.contains(event.target)) return;
        tradeSettingsPanel.hidden = true;
        toggleTradeSettingsButton?.setAttribute("aria-expanded", "false");
    });

    const indicatorMenuItems = Array.from(document.querySelectorAll(".indicator-menu-item"));
    const indicatorConfigs = Array.from(document.querySelectorAll("[data-indicator-config]"));
    indicatorMenuItems.forEach((menuItem) => {
        menuItem.addEventListener("click", () => {
            const selectedIndicator = menuItem.dataset.indicator;
            indicatorMenuItems.forEach((item) => {
                const isActive = item === menuItem;
                item.classList.toggle("is-active", isActive);
                item.setAttribute("aria-selected", String(isActive));
            });
            indicatorConfigs.forEach((config) => {
                config.hidden = config.dataset.indicatorConfig !== selectedIndicator;
            });
        });
    });

    const indicators = window.ChartIndicators || {};
    if (indicators.vp?.configure) {
        indicators.vp.configure({
            statusElement: volumeProfileStatusElement,
            formatTime,
            getInterval: () => state.interval,
            onChange: draw
        });
    }

    function setStatus(message, stateName = "") {
        if (!statusElement) return;
        statusElement.textContent = message;
        statusElement.dataset.state = stateName;
    }

    function updateTradeSettings() {
        if (!balanceInput && !marginInput && !leverageInput && !tradeSideInput) return;
        const balance = balanceInput && balanceInput.value !== "" ? Number(balanceInput.value) : null;
        const margin = marginInput && marginInput.value !== "" ? Number(marginInput.value) : null;
        const leverage = leverageInput && leverageInput.value !== "" ? Number(leverageInput.value) : null;
        let error = "";

        if (balance !== null && (!Number.isFinite(balance) || balance < 0)) {
            error = "Balance 0 буюу түүнээс их байх ёстой.";
        } else if (margin !== null && (!Number.isFinite(margin) || margin < 0)) {
            error = "Margin 0 буюу түүнээс их байх ёстой.";
        } else if (balance !== null && margin !== null && margin > balance) {
            error = "Margin нь Balance-аас их байж болохгүй.";
        } else if (leverage !== null && (!Number.isInteger(leverage) || leverage < 1 || leverage > 125)) {
            error = "Leverage 1–125 бүхэл тоо байх ёстой.";
        }
    }

    function formatPrice(value) {
        const price = Number(value);
        if (!Number.isFinite(price)) return "—";
        const digits = price >= 1000 ? 2 : price >= 1 ? 4 : price >= 0.001 ? 6 : 8;
        return price.toLocaleString("en-US", {
            minimumFractionDigits: 0,
            maximumFractionDigits: digits
        });
    }

    function formatTime(timestamp) {
        const date = new Date(timestamp);
        const options = /[dwM]$/.test(state.interval)
            ? { timeZone: state.timezone, month: "short", day: "2-digit" }
            : { timeZone: state.timezone, month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false };
        return new Intl.DateTimeFormat("en-GB", options).format(date);
    }


    function formatCrosshairTime(timestamp) {
        return new Intl.DateTimeFormat("en-GB", {
            timeZone: state.timezone,
            year: "numeric",
            month: "short",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        }).format(new Date(timestamp));
    }

    function getEasternDateParts(now = new Date()) {
        const parts = new Intl.DateTimeFormat("en-US", {
            timeZone: "America/New_York",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23"
        }).formatToParts(now);
        const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
        return {
            year: Number(values.year),
            month: Number(values.month),
            day: Number(values.day),
            weekday: values.weekday,
            hour: Number(values.hour),
            minute: Number(values.minute)
        };
    }

    function utcDateKey(year, month, day) {
        return Date.UTC(year, month - 1, day);
    }

    function nthWeekdayDate(year, month, weekdayIndex, occurrence) {
        const first = new Date(Date.UTC(year, month - 1, 1));
        const firstWeekday = first.getUTCDay();
        const day = 1 + ((weekdayIndex - firstWeekday + 7) % 7) + (occurrence - 1) * 7;
        return day;
    }

    function lastWeekdayDate(year, month, weekdayIndex) {
        const last = new Date(Date.UTC(year, month, 0));
        return last.getUTCDate() - ((last.getUTCDay() - weekdayIndex + 7) % 7);
    }

    function observedHoliday(year, month, day) {
        const date = new Date(utcDateKey(year, month, day));
        if (date.getUTCDay() === 6) {
            date.setUTCDate(date.getUTCDate() - 1);
        } else if (date.getUTCDay() === 0) {
            date.setUTCDate(date.getUTCDate() + 1);
        }
        return [date.getUTCMonth() + 1, date.getUTCDate()];
    }

    function easterSunday(year) {
        const a = year % 19;
        const b = Math.floor(year / 100);
        const c = year % 100;
        const d = Math.floor(b / 4);
        const e = b % 4;
        const f = Math.floor((b + 8) / 25);
        const g = Math.floor((b - f + 1) / 3);
        const h = (19 * a + b - d - g + 15) % 30;
        const i = Math.floor(c / 4);
        const k = c % 4;
        const l = (32 + 2 * e + 2 * i - h - k) % 7;
        const m = Math.floor((a + 11 * h + 22 * l) / 451);
        const month = Math.floor((h + l - 7 * m + 114) / 31);
        const day = ((h + l - 7 * m + 114) % 31) + 1;
        return [month, day];
    }

    function goldMarketStatus(now = new Date()) {
        const eastern = getEasternDateParts(now);
        const month = eastern.month;
        const day = eastern.day;
        const year = eastern.year;
        const weekdayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(eastern.weekday);
        const minutes = eastern.hour * 60 + eastern.minute;
        const dateMatches = (holidayMonth, holidayDay) => month === holidayMonth && day === holidayDay;

        const holidays = [
            { name: "New Year's Day", date: observedHoliday(year, 1, 1) },
            { name: "Martin Luther King Jr. Day", date: [1, nthWeekdayDate(year, 1, 1, 3)] },
            { name: "Presidents' Day", date: [2, nthWeekdayDate(year, 2, 1, 3)] },
            { name: "Memorial Day", date: [5, lastWeekdayDate(year, 5, 1)] },
            { name: "Juneteenth", date: observedHoliday(year, 6, 19) },
            { name: "Independence Day", date: observedHoliday(year, 7, 4) },
            { name: "Labor Day", date: [9, nthWeekdayDate(year, 9, 1, 1)] },
            { name: "Thanksgiving", date: [11, nthWeekdayDate(year, 11, 4, 4)] },
            { name: "Christmas Day", date: observedHoliday(year, 12, 25) }
        ];

        const easter = easterSunday(year);
        const easterSundayDate = new Date(utcDateKey(year, easter[0], easter[1]));
        easterSundayDate.setUTCDate(easterSundayDate.getUTCDate() - 2);

        if (weekdayIndex === 6) {
            return { state: "closed", label: "Алтны зах зээл амарсан · Weekend" };
        }
        if (weekdayIndex === 0 && minutes < 18 * 60) {
            return { state: "closed", label: "Алтны зах зээл амарсан · Sunday open 18:00 ET" };
        }

        const holiday = holidays.find(item => dateMatches(item.date[0], item.date[1]));
        if (holiday) {
            return { state: "closed", label: `Алтны зах зээл амарсан · ${holiday.name}` };
        }
        if (month === easterSundayDate.getUTCMonth() + 1 &&
            day === easterSundayDate.getUTCDate()) {
            return { state: "closed", label: "Алтны зах зээл амарсан · Good Friday" };
        }

        const thanksgivingDay = nthWeekdayDate(year, 11, 4, 4);
        if (month === 11 && day === thanksgivingDay + 1 && minutes >= 13 * 60) {
            return { state: "closed", label: "Алтны зах зээл багачилж хаагдсан · Early close" };
        }
        if (month === 7 && day === 3 && minutes >= 13 * 60) {
            return { state: "closed", label: "Алтны зах зээл багачилж хаагдсан · Early close" };
        }
        if (month === 12 && day === 24 && minutes >= 13 * 60) {
            return { state: "closed", label: "Алтны зах зээл багачилж хаагдсан · Early close" };
        }

        if (weekdayIndex >= 1 && weekdayIndex <= 5 && minutes >= 17 * 60 && minutes < 18 * 60) {
            return { state: "maintenance", label: "Алтны зах зээл засварт · 17:00–18:00 ET" };
        }
        if (weekdayIndex === 5 && minutes >= 17 * 60) {
            return { state: "closed", label: "Алтны зах зээл амарсан · Weekend" };
        }

        return {
            state: "open",
            label: "Алтны зах зээл нээлттэй · COMEX/XAU"
        };
    }

    function updateGoldMarketStatus() {
        if (!goldMarketStatusElement) return;
        if (state.market !== "gold") {
            goldMarketStatusElement.hidden = true;
            goldMarketStatusElement.removeAttribute("data-state");
            return;
        }
        const status = goldMarketStatus();
        goldMarketStatusElement.textContent = status.label;
        goldMarketStatusElement.dataset.state = status.state;
        goldMarketStatusElement.hidden = false;
    }

    window.MglGoldMarketStatus = goldMarketStatus;

    function nextCandleTime(now = Date.now()) {
        const match = /^(\d+)([smhdwM])$/.exec(state.interval);
        if (!match) return now;
        const count = Number(match[1]);
        const unit = match[2];

        if (unit === "M") {
            const nextMonth = new Date(now);
            nextMonth.setUTCDate(1);
            nextMonth.setUTCHours(0, 0, 0, 0);
            nextMonth.setUTCMonth(nextMonth.getUTCMonth() + count);
            return nextMonth.getTime();
        }
        if (unit === "w") {
            const day = 24 * 60 * 60 * 1000;
            const startOfDay = Math.floor(now / day) * day;
            const weekday = new Date(now).getUTCDay();
            const daysToMonday = (8 - weekday) % 7 || 7;
            return startOfDay + daysToMonday * day;
        }

        const duration = count * ({
            s: 1000,
            m: 60 * 1000,
            h: 60 * 60 * 1000,
            d: 24 * 60 * 60 * 1000
        })[unit];
        return (Math.floor(now / duration) + 1) * duration;
    }

    function updateCountdown() {
        if (!countdownElement) return;
        const secondsLeft = Math.max(0, Math.ceil((nextCandleTime() - Date.now()) / 1000));
        const hours = Math.floor(secondsLeft / 3600);
        const minutes = Math.floor((secondsLeft % 3600) / 60);
        const seconds = secondsLeft % 60;
        countdownElement.textContent = hours > 0
            ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
            : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
        updateGoldMarketStatus();
    }

    function updateOhlc(candle) {
        if (!candle) return;
        const rising = candle[4] >= candle[1];
        if (ohlcElements.symbol) ohlcElements.symbol.textContent = state.symbol;
        if (ohlcElements.open) ohlcElements.open.textContent = formatPrice(candle[1]);
        if (ohlcElements.high) ohlcElements.high.textContent = formatPrice(candle[2]);
        if (ohlcElements.low) ohlcElements.low.textContent = formatPrice(candle[3]);
        if (ohlcElements.close) {
            ohlcElements.close.textContent = formatPrice(candle[4]);
            ohlcElements.close.dataset.value = rising ? "up" : "down";
        }
        canvas.setAttribute("aria-label", `${state.symbol} үнийн график`);
    }

    function parseCandles(rows) {
        if (!Array.isArray(rows)) throw new Error("Биржээс буруу өгөгдөл ирлээ.");
        return rows.map(row => {
            const candle = [0, 1, 2, 3, 4, 5].map(index => Number(row[index]));
            if (candle.length !== 6 || !candle.every(Number.isFinite)) {
                throw new Error("Лааны өгөгдөл дутуу эсвэл буруу байна.");
            }
            return candle;
        });
    }

    function intervalDuration(interval) {
        const match = /^(\d+)([smhdwM])$/.exec(interval);
        if (!match) return 60 * 1000;
        const count = Number(match[1]);
        const unit = match[2];
        if (unit === "M" || unit === "w") return null;
        return count * ({
            s: 1000,
            m: 60 * 1000,
            h: 60 * 60 * 1000,
            d: 24 * 60 * 60 * 1000
        })[unit];
    }

    function goldBucketStart(timestamp, interval) {
        const date = new Date(timestamp);
        const match = /^(\d+)([smhdwM])$/.exec(interval);
        if (!match) return timestamp;
        const count = Number(match[1]);
        const unit = match[2];

        if (unit === "M") {
            const monthIndex = date.getUTCFullYear() * 12 + date.getUTCMonth();
            const bucketIndex = Math.floor(monthIndex / count) * count;
            return Date.UTC(Math.floor(bucketIndex / 12), bucketIndex % 12, 1);
        }
        if (unit === "w") {
            const day = 24 * 60 * 60 * 1000;
            const start = Math.floor(timestamp / day) * day;
            const daysSinceMonday = (date.getUTCDay() + 6) % 7;
            return start - daysSinceMonday * day;
        }

        const duration = intervalDuration(interval);
        return duration ? Math.floor(timestamp / duration) * duration : timestamp;
    }

    function aggregateGoldCandles(candles, interval) {
        if (interval === "1m") return candles;
        const buckets = new Map();
        for (const candle of candles) {
            const timestamp = Number(candle[0]);
            const open = Number(candle[1]);
            const high = Number(candle[2]);
            const low = Number(candle[3]);
            const close = Number(candle[4]);
            const volume = Number(candle[5] || 0);
            if (![timestamp, open, high, low, close, volume].every(Number.isFinite)) continue;

            const bucketStart = goldBucketStart(timestamp, interval);
            const existing = buckets.get(bucketStart);
            if (!existing) {
                buckets.set(bucketStart, [bucketStart, open, high, low, close, volume]);
                continue;
            }
            existing[2] = Math.max(existing[2], high);
            existing[3] = Math.min(existing[3], low);
            existing[4] = close;
            existing[5] += volume;
        }
        return [...buckets.values()].sort((left, right) => left[0] - right[0]);
    }

    function endpoint(limit, endTime = null) {
        const base = state.market === "futures" || state.market === "gold"
            ? "https://fapi.binance.com/fapi/v1/klines"
            : "https://api.binance.com/api/v3/klines";
        const params = new URLSearchParams({
            symbol: state.feedSymbol,
            interval: state.interval,
            limit: String(limit)
        });
        if (Number.isFinite(endTime)) {
            params.set("endTime", String(endTime));
        }
        return `${base}?${params}`;
    }

    async function fetchHistory(controller) {
        if (state.market === "gold") {
            const response = await fetch("/api/news?endpoint=twelve-gold&action=history&limit=10000", {
                cache: "no-store",
                signal: controller.signal
            });
            const payload = await response.json();
            if (!response.ok) {
                throw new Error(payload?.error || `Gold history request failed (HTTP ${response.status}).`);
            }
            if (!Array.isArray(payload.candles)) {
                throw new Error("Gold history response was invalid.");
            }
            const goldMap = new Map();
            payload.candles.map((candle) => [
                Number(candle[0]),
                Number(candle[1]),
                Number(candle[2]),
                Number(candle[3]),
                Number(candle[4]),
                Number(candle[5] || 0)
            ]).filter((candle) => candle.every(Number.isFinite))
                .forEach((candle) => goldMap.set(candle[0], candle));
            const goldCandles = [...goldMap.values()]
                .sort((a, b) => a[0] - b[0])
                .slice(-HISTORY_LIMIT);
            return aggregateGoldCandles(goldCandles, state.interval).slice(-HISTORY_LIMIT);
        }

        const candleMap = new Map();
        let endTime = null;
        let remaining = HISTORY_LIMIT;

        while (remaining > 0) {
            const limit = Math.min(API_BATCH_LIMIT, remaining);
            const response = await fetch(endpoint(limit, endTime), {
                cache: "no-store",
                signal: controller.signal
            });
            const payload = await response.json();
            if (!response.ok) {
                throw new Error(payload?.msg || `Биржийн хүсэлт амжилтгүй (HTTP ${response.status}).`);
            }

            const batch = parseCandles(payload);
            if (!batch.length) break;

            batch.forEach(candle => candleMap.set(candle[0], candle));
            remaining = HISTORY_LIMIT - candleMap.size;
            if (batch.length < limit) break;

            const earliestTime = batch[0][0];
            if (!Number.isFinite(earliestTime) || earliestTime === endTime) break;
            endTime = earliestTime - 1;
        }

        return Array.from(candleMap.values())
            .sort((a, b) => a[0] - b[0])
            .slice(-HISTORY_LIMIT);
    }

    function calculateIndicators() {
        const closes = state.candles.map(candle => candle[4]);
        if (!closes.length) {
            state.indicators = { macd: [], signal: [], histogram: [], rsi: [], ema1: [], ema2: [], ma1: [], ma2: [] };
            if (indicators.vp) {
                indicators.vp.updateCandles([]);
                indicators.vp.updateInterval(state.interval);
                indicators.vp.clear();
            }
            return;
        }
        const macd = indicators.macd?.calculate
            ? indicators.macd.calculate(closes, state.periods)
            : { macd: [], signal: [], histogram: [] };
        state.indicators = {
            macd: macd.macd || [],
            signal: macd.signal || [],
            histogram: macd.histogram || [],
            rsi: indicators.rsi?.calculate
                ? indicators.rsi.calculate(closes, state.periods.rsi)
                : [],
            ema1: indicators.ema?.calculate
                ? indicators.ema.calculate(closes, state.periods.ema1)
                : [],
            ema2: indicators.ema?.calculate
                ? indicators.ema.calculate(closes, state.periods.ema2)
                : [],
            ma1: indicators.ma?.calculate
                ? indicators.ma.calculate(closes, state.periods.ma1)
                : [],
            ma2: indicators.ma?.calculate
                ? indicators.ma.calculate(closes, state.periods.ma2)
                : []
        };
        if (indicators.vp) {
            indicators.vp.updateCandles(state.candles);
            indicators.vp.updateInterval(state.interval);
        }
    }

    async function loadHistory(resetView = true) {
        const symbol = symbolInput.value.trim().toUpperCase();
        if (!/^[A-Z0-9]{2,20}$/.test(symbol)) {
            setStatus("Арилжааны хослолын нэр буруу байна.", "error");
            symbolInput?.focus?.();
            return;
        }

        disconnectLiveStream();
        const chartChanged = symbol !== state.symbol ||
            marketInput.value !== state.market ||
            intervalInput.value !== state.interval;
        state.symbol = symbol;
        state.market = marketInput.value;
        state.feedSymbol = state.market === "gold"
            ? "XAUUSDT"
            : state.symbol;
        state.interval = intervalInput.value;
        symbolInput.value = symbol;

        if (chartChanged) {
            state.candles = [];
            calculateIndicators();
            draw();
        }

        if (resetView) {
            state.visible = 100;
            state.offset = 0;
            state.priceScale = 1;
            state.priceShift = 0;
        }

        const requestId = ++state.requestId;
        state.controller?.abort();
        const controller = new AbortController();
        state.controller = controller;
        state.loading = true;
        if (reloadButton) reloadButton.disabled = true;
        setStatus(`${state.symbol} · ${state.market} · ${state.interval} ачаалж байна...`);

        try {
            const candles = await fetchHistory(controller);
            if (!candles.length) throw new Error("Энэ хослолд лааны өгөгдөл олдсонгүй.");
            if (requestId !== state.requestId) return;

            state.candles = candles.slice(-HISTORY_LIMIT);
            state.offset = Math.min(state.offset, Math.max(0, state.candles.length - state.visible));
            calculateIndicators();
            updateOhlc(state.candles[state.candles.length - 1]);
            setStatus(`${state.symbol} · ${state.market} · ${state.interval} · ${state.candles.length} лаа`, "live");
            draw();
            connectLiveStream();
        } catch (error) {
            if (error.name === "AbortError" || requestId !== state.requestId) return;
            setStatus(`График ачаалж чадсангүй: ${error.message}`, "error");
            if (state.candles.length) connectLiveStream();
            draw();
        } finally {
            if (requestId === state.requestId) {
                state.loading = false;
                state.controller = null;
                if (reloadButton) reloadButton.disabled = false;
            }
        }
    }

    function liveStreamUrl() {
        const host = state.market === "futures" || state.market === "gold"
            ? "wss://fstream.binance.com/ws/"
            : "wss://stream.binance.com:9443/ws/";
        return `${host}${state.feedSymbol.toLowerCase()}@kline_${state.interval}`;
    }

    function disconnectLiveStream() {
        liveStream.generation += 1;
        window.clearInterval(liveStream.goldTimer);
        liveStream.goldTimer = null;
        window.clearTimeout(liveStream.retryTimer);
        liveStream.retryTimer = null;
        liveStream.retryDelay = 1000;
        const socket = liveStream.socket;
        liveStream.socket = null;
        if (socket && socket.readyState < WebSocket.CLOSING) {
            socket.close(1000, "Chart settings changed");
        }
    }

    function connectLiveStream() {
        disconnectLiveStream();
        if (state.market === "gold") {
            const generation = liveStream.generation;
            liveStream.goldTimer = window.setInterval(() => pollGoldLatest(generation), 1000);
            pollGoldLatest(generation);
            setStatus(`${state.symbol} · Gold · ${state.interval} · Twelve Data live`, "live");
            return;
        }
        openLiveStream(liveStream.generation);
    }

    async function pollGoldLatest(generation) {
        if (generation !== liveStream.generation || state.market !== "gold") return;
        try {
            const response = await fetch("/api/news?endpoint=twelve-gold&action=latest", { cache: "no-store" });
            const payload = await response.json();
            if (!response.ok || !Array.isArray(payload.candle)) return;

            const candle = payload.candle.map((value, index) =>
                index === 0 ? Number(value) : Number(value)
            );
            if (!candle.every(Number.isFinite)) return;

            let added = false;
            if (state.interval === "1m") {
                const lastIndex = state.candles.length - 1;
                const lastTime = state.candles[lastIndex]?.[0];
                if (candle[0] < lastTime) return;
                added = candle[0] > lastTime;
                if (added) {
                    state.candles.push(candle);
                    if (state.candles.length > HISTORY_LIMIT) state.candles.shift();
                } else if (lastIndex >= 0) {
                    state.candles[lastIndex] = candle;
                }
            } else {
                const bucketStart = goldBucketStart(candle[0], state.interval);
                const lastIndex = state.candles.length - 1;
                if (candle[0] < (state.candles[lastIndex]?.[0] || 0)) return;
                if (lastIndex >= 0 && state.candles[lastIndex][0] === bucketStart) {
                    const existing = state.candles[lastIndex];
                    existing[2] = Math.max(existing[2], candle[2]);
                    existing[3] = Math.min(existing[3], candle[3]);
                    existing[4] = candle[4];
                    existing[5] = candle[5] || 0;
                } else {
                    state.candles.push([
                        bucketStart,
                        candle[1],
                        candle[2],
                        candle[3],
                        candle[4],
                        candle[5] || 0
                    ]);
                    added = true;
                    if (state.candles.length > HISTORY_LIMIT) state.candles.shift();
                }
            }
            if (state.offset > 0 && added) {
                state.offset = Math.min(state.offset + 1, Math.max(0, state.candles.length - state.visible));
            }
            if (!liveRenderScheduled) {
                liveRenderScheduled = true;
                window.requestAnimationFrame(() => {
                    liveRenderScheduled = false;
                    calculateIndicators();
                    if (state.offset === 0) updateOhlc(state.candles[state.candles.length - 1]);
                    draw();
                });
            }
        } catch (error) {
            console.error("Twelve Data Gold polling error:", error);
        }
    }

    function scheduleLiveReconnect(generation) {
        if (generation !== liveStream.generation) return;
        setStatus(`${state.symbol} · ${state.market} · ${state.interval} · WebSocket тасарлаа, дахин холбож байна...`, "error");
        const delay = liveStream.retryDelay;
        liveStream.retryDelay = Math.min(liveStream.retryDelay * 2, 30000);
        liveStream.retryTimer = window.setTimeout(() => {
            liveStream.retryTimer = null;
            if (generation === liveStream.generation) openLiveStream(generation);
        }, delay);
    }

    function openLiveStream(generation) {
        if (generation !== liveStream.generation || !state.candles.length) return;

        let socket;
        try {
            socket = new WebSocket(liveStreamUrl());
        } catch (error) {
            console.error("Could not open Binance WebSocket:", error);
            scheduleLiveReconnect(generation);
            return;
        }
        liveStream.socket = socket;

        socket.addEventListener("open", () => {
            if (generation !== liveStream.generation) {
                socket.close(1000, "Stale chart stream");
                return;
            }
            liveStream.retryDelay = 1000;
            setStatus(`${state.symbol} · ${state.market} · ${state.interval} · WebSocket live`, "live");
        });

        socket.addEventListener("message", event => {
            try {
                if (generation !== liveStream.generation) return;
                const message = JSON.parse(event.data);
                const kline = message?.k;
                if (message?.e !== "kline" || !kline) return;
                const candle = [
                    Number(kline.t),
                    Number(kline.o),
                    Number(kline.h),
                    Number(kline.l),
                    Number(kline.c),
                    Number(kline.v)
                ];
                if (!candle.every(Number.isFinite)) {
                    throw new Error("Binance WebSocket лааны өгөгдөл буруу байна.");
                }

                const lastIndex = state.candles.length - 1;
                const lastTime = state.candles[lastIndex][0];
                if (candle[0] < lastTime) return;
                const added = candle[0] > lastTime;
                if (added) {
                    state.candles.push(candle);
                    if (state.candles.length > HISTORY_LIMIT) state.candles.shift();
                } else {
                    state.candles[lastIndex] = candle;
                }
                if (state.offset > 0 && added) {
                    state.offset = Math.min(state.offset + 1, Math.max(0, state.candles.length - state.visible));
                }

                if (!liveRenderScheduled) {
                    liveRenderScheduled = true;
                    window.requestAnimationFrame(() => {
                        liveRenderScheduled = false;
                        calculateIndicators();
                        if (state.offset === 0) updateOhlc(state.candles[state.candles.length - 1]);
                        draw();
                    });
                }
            } catch (error) {
                console.error("Binance WebSocket message error:", error);
            }
        });

        socket.addEventListener("error", event => {
            console.error("Binance WebSocket error:", event);
        });

        socket.addEventListener("close", event => {
            if (liveStream.socket === socket) liveStream.socket = null;
            if (generation !== liveStream.generation) return;
            scheduleLiveReconnect(generation);
            if (event.code !== 1000) {
                console.warn("Binance WebSocket closed:", event.code, event.reason);
            }
        });
    }


    function draw() {
        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        const wallColors = chartWall === "light"
            ? {
                background: "#f8fafc",
                grid: "#d7e0ea",
                timeGrid: "#e7edf4",
                axisText: "#475569",
                crosshair: "rgba(51, 65, 85, .55)",
                hoverPriceBackground: "#e2e8f0",
                hoverLabelBackground: "#e2e8f0",
                hoverLabelBorder: "#94a3b8",
                hoverLabelText: "#1e293b"
            }
            : {
                background: "#080b10",
                grid: "#17202b",
                timeGrid: "#111923",
                axisText: "#8795a7",
                crosshair: "rgba(214, 225, 238, .5)",
                hoverPriceBackground: "#252014",
                hoverLabelBackground: "#151d28",
                hoverLabelBorder: "#384658",
                hoverLabelText: "#d5deea"
            };

        const ratio = window.devicePixelRatio || 1;
        const width = Math.round(bounds.width * ratio);
        const height = Math.round(bounds.height * ratio);
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, bounds.width, bounds.height);
        ctx.fillStyle = wallColors.background;
        ctx.fillRect(0, 0, bounds.width, bounds.height);

        if (!state.candles.length) {
            ctx.fillStyle = wallColors.axisText;
            ctx.font = "13px Inter, Arial, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("Лааны өгөгдөл хүлээж байна", bounds.width / 2, bounds.height / 2);
            return;
        }

        const plotLeft = LEFT;
        const plotTop = TOP;
        const plotWidth = Math.max(1, bounds.width - LEFT - RIGHT);
        const availableHeight = Math.max(1, bounds.height - TOP - BOTTOM);
        const showMacd = showMacdInput?.checked === true && Boolean(indicators.macd?.draw);
        const showRsi = showRsiInput?.checked === true && Boolean(indicators.rsi?.draw);
        const panelGap = 9;
        let mainHeight = availableHeight;
        let macdTop = null;
        let macdHeight = 0;
        let rsiTop = null;
        let rsiHeight = 0;
        const indicatorCount = Number(showMacd) + Number(showRsi);

        if (indicatorCount === 2) {
            mainHeight = availableHeight * 0.70;
            const indicatorHeight = (availableHeight - mainHeight - panelGap * 2) / 2;
            macdTop = plotTop + mainHeight + panelGap;
            macdHeight = indicatorHeight;
            rsiTop = macdTop + macdHeight + panelGap;
            rsiHeight = indicatorHeight;
        } else if (indicatorCount === 1) {
            mainHeight = availableHeight * 0.70;
            const indicatorHeight = availableHeight - mainHeight - panelGap;
            if (showMacd) {
                macdTop = plotTop + mainHeight + panelGap;
                macdHeight = indicatorHeight;
            } else {
                rsiTop = plotTop + mainHeight + panelGap;
                rsiHeight = indicatorHeight;
            }
        }

        const plotBottom = plotTop + availableHeight;
        const end = state.candles.length - state.offset;
        const start = Math.max(0, end - state.visible);
        const candles = state.candles.slice(start, end);
        if (!candles.length) return;

        const barWidth = plotWidth / candles.length;
        const rangePrices = candles.flatMap(candle => [candle[2], candle[3]]);
        if (indicators.ema && showEma1Input?.checked) rangePrices.push(...state.indicators.ema1.slice(start, end).filter(Number.isFinite));
        if (indicators.ema && showEma2Input?.checked) rangePrices.push(...state.indicators.ema2.slice(start, end).filter(Number.isFinite));
        if (indicators.ma && showMa1Input?.checked) rangePrices.push(...state.indicators.ma1.slice(start, end).filter(Number.isFinite));
        if (indicators.ma && showMa2Input?.checked) rangePrices.push(...state.indicators.ma2.slice(start, end).filter(Number.isFinite));
        let minPrice = Math.min(...rangePrices);
        let maxPrice = Math.max(...rangePrices);
        if (maxPrice === minPrice) {
            const padding = Math.max(maxPrice * 0.001, 0.001);
            maxPrice += padding;
            minPrice -= padding;
        }
        const baseMidpoint = (maxPrice + minPrice) / 2;
        const baseRange = (maxPrice - minPrice) * 1.1;
        const midpoint = baseMidpoint + state.priceShift;
        const halfRange = baseRange * 0.5 * state.priceScale;
        maxPrice = midpoint + halfRange;
        minPrice = midpoint - halfRange;
        const priceToY = price => plotTop + ((maxPrice - price) / (maxPrice - minPrice)) * mainHeight;

        state.layout = {
            plotLeft, plotTop, plotWidth, mainHeight, plotBottom, barWidth, start, candles,
            minPrice, maxPrice, baseMidpoint, baseRange
        };
        window.dispatchEvent(new CustomEvent("paidSignalLayout", {
            detail: {
                ...state.layout,
                market: state.market,
                symbol: state.symbol,
                interval: state.interval,
                visibleCandles: candles,
                allCandles: state.candles.slice()
            }
        }));

        ctx.font = "10px Inter, Arial, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        for (let tick = 0; tick <= 6; tick++) {
            const price = maxPrice - (maxPrice - minPrice) * tick / 6;
            const y = plotTop + mainHeight * tick / 6;
            ctx.strokeStyle = wallColors.grid;
            ctx.beginPath();
            ctx.moveTo(plotLeft, y);
            ctx.lineTo(plotLeft + plotWidth, y);
            ctx.stroke();
            ctx.fillStyle = wallColors.axisText;
            ctx.fillText(formatPrice(price), plotLeft + plotWidth + 5, y);
        }

        const tickCount = Math.max(2, Math.floor(plotWidth / 125));
        const tickStep = Math.max(1, Math.ceil(candles.length / tickCount));
        const chartBottom = rsiTop !== null ? rsiTop + rsiHeight :
            macdTop !== null ? macdTop + macdHeight : plotTop + mainHeight;
        for (let index = 0; index < candles.length; index += tickStep) {
            const x = plotLeft + (index + 0.5) * barWidth;
            ctx.strokeStyle = wallColors.timeGrid;
            ctx.beginPath();
            ctx.moveTo(x, plotTop);
            ctx.lineTo(x, chartBottom);
            ctx.stroke();
            ctx.fillStyle = wallColors.axisText;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.fillText(formatTime(candles[index][0]), x, plotBottom + 5);
        }

        candles.forEach((candle, index) => {
            const [, open, high, low, close] = candle;
            const x = plotLeft + (index + 0.5) * barWidth;
            const openY = priceToY(open);
            const closeY = priceToY(close);
            const rising = close >= open;
            const color = window.ChartCandleColors?.get?.(rising) || (rising ? "#26c98b" : "#f05d68");
            ctx.strokeStyle = color;
            ctx.fillStyle = color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, priceToY(high));
            ctx.lineTo(x, priceToY(low));
            ctx.stroke();
            const bodyWidth = Math.max(0.5, barWidth - Math.min(1.2, barWidth * 0.12));
            ctx.fillRect(x - bodyWidth / 2, Math.min(openY, closeY), bodyWidth, Math.max(1, Math.abs(closeY - openY)));
        });

        const averageOptions = { start, candles, plotLeft, plotWidth, barWidth, priceToY };
        if (indicators.ema && showEma1Input?.checked) indicators.ema.draw(ctx, state.indicators.ema1, "#f0b90b", averageOptions);
        if (indicators.ema && showEma2Input?.checked) indicators.ema.draw(ctx, state.indicators.ema2, "#38bdf8", averageOptions);
        if (indicators.ma && showMa1Input?.checked) indicators.ma.draw(ctx, state.indicators.ma1, "#f472b6", averageOptions);
        if (indicators.ma && showMa2Input?.checked) indicators.ma.draw(ctx, state.indicators.ma2, "#a3e635", averageOptions);

        const vpSelection = indicators.vp?.getSelection?.() || null;
        if (indicators.vp && vpSelection) {
            indicators.vp.drawSelection(ctx, vpSelection, plotLeft, plotTop, plotWidth, mainHeight, barWidth);
        }
        if (indicators.vp?.isEnabled?.() && vpSelection) {
            const profile = indicators.vp.calculate(vpSelection);
            if (profile) indicators.vp.drawProfile(ctx, profile, priceToY, plotLeft, plotTop, plotWidth, mainHeight);
        }

        const latest = candles[candles.length - 1][4];
        const latestY = priceToY(latest);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = window.getSiteAccentColor();
        ctx.beginPath();
        ctx.moveTo(plotLeft, latestY);
        ctx.lineTo(plotLeft + plotWidth, latestY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = window.getSiteAccentColor();
        ctx.textAlign = "left";
        ctx.font = "9px Inter, Arial, sans-serif";
        ctx.fillRect(plotLeft + plotWidth + 2, latestY - 9, RIGHT - 4, 18);
        ctx.fillStyle = "#080b10";
        ctx.textBaseline = "middle";
        ctx.fillText(formatPrice(latest), plotLeft + plotWidth + 5, latestY);

        const hover = state.hover;
        const insideChart = hover && hover.y >= plotTop && hover.y <= chartBottom;
        const insidePricePanel = insideChart && hover.y <= plotTop + mainHeight;
        const insidePlotX = hover && hover.x >= plotLeft && hover.x <= plotLeft + plotWidth;
        const hoverIndex = insideChart && insidePlotX
        ? start + Math.min(candles.length - 1, Math.max(0, Math.floor((hover.x - plotLeft) / barWidth)))
        : null;

        if (showMacd && indicators.macd?.draw) indicators.macd.draw(ctx, state.indicators, state.periods, {
            start, candles, plotLeft, plotWidth, top: macdTop, height: macdHeight, barWidth, hoverIndex
        });

        if (showRsi && indicators.rsi?.draw) indicators.rsi.draw(ctx, state.indicators.rsi, state.periods.rsi, {
            start, candles, plotLeft, plotWidth, top: rsiTop, height: rsiHeight, barWidth, hoverIndex
        });

        if (insideChart && (insidePlotX || hover.x > plotLeft + plotWidth)) {
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = wallColors.crosshair;
        ctx.beginPath();
        if (insidePlotX) {
            const crossX = plotLeft + (hoverIndex - start + 0.5) * barWidth;
            ctx.moveTo(crossX, plotTop);
            ctx.lineTo(crossX, chartBottom);
        }
        ctx.moveTo(plotLeft, hover.y);
        ctx.lineTo(plotLeft + plotWidth, hover.y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (insidePricePanel) {
            const crossPrice = maxPrice - ((hover.y - plotTop) / mainHeight) * (maxPrice - minPrice);
            ctx.fillStyle = wallColors.hoverPriceBackground;
            ctx.fillRect(plotLeft + plotWidth + 2, hover.y - 10, RIGHT - 4, 20);
            ctx.strokeStyle = window.getSiteAccentColor();
            ctx.strokeRect(plotLeft + plotWidth + 2, hover.y - 10, RIGHT - 4, 20);
            ctx.fillStyle = window.getSiteAccentColor();
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.font = "9px Inter, Arial, sans-serif";
            ctx.fillText(formatPrice(crossPrice), plotLeft + plotWidth + 5, hover.y);
        } else if (hoverIndex !== null) {
            const activeMacd = state.indicators.macd[hoverIndex];
            const activeSignal = state.indicators.signal[hoverIndex];
            const activeRsi = state.indicators.rsi[hoverIndex];
            
        }

        if (hoverIndex !== null) {
            const candle = state.candles[hoverIndex];
            updateOhlc(candle);
            const label = formatCrosshairTime(candle[0]);
            const labelWidth = Math.min(152, plotWidth);
            const crossX = plotLeft + (hoverIndex - start + 0.5) * barWidth;
            const labelX = Math.max(plotLeft, Math.min(crossX - labelWidth / 2, plotLeft + plotWidth - labelWidth));
            const labelY = Math.min(bounds.height - 22, plotBottom + 3);
            ctx.fillStyle = wallColors.hoverLabelBackground;
            ctx.fillRect(labelX, labelY, labelWidth, 18);
            ctx.strokeStyle = wallColors.hoverLabelBorder;
            ctx.strokeRect(labelX, labelY, labelWidth, 18);
            ctx.fillStyle = wallColors.hoverLabelText;
            ctx.font = "10px Inter, Arial, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, labelX + labelWidth / 2, labelY + 9);
        } else if (insidePricePanel) {
            updateOhlc(state.candles[state.candles.length - 1]);
        }
        } else {
        updateOhlc(state.candles[state.candles.length - 1]);
        }
    }

    function onPointerDown(event) {
        if (!state.layout) return;
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const { plotLeft, plotTop, plotWidth, mainHeight, plotBottom, barWidth } = state.layout;
        const insideChart = y >= plotTop && y <= plotBottom;
        const onPriceScale = x > plotLeft + plotWidth && y >= plotTop && y <= plotTop + mainHeight;
        if (!insideChart || (!onPriceScale && (x < plotLeft || x > plotLeft + plotWidth))) return;

        if (indicators.vp?.isEnabled?.()) {
            if (indicators.vp.getSelection()) return;
            if (x < plotLeft || x > plotLeft + plotWidth || y > plotTop + mainHeight) return;
            const index = state.layout.start +
                Math.min(state.layout.candles.length - 1, Math.max(0,
                    Math.floor((x - plotLeft) / barWidth)));
            const candleTime = state.candles[index]?.[0];
            if (!candleTime) return;
            indicators.vp.begin(state.layout, candleTime);
            state.drag = { mode: "volumeProfile" };
            canvas.setPointerCapture(event.pointerId);
            canvas.style.cursor = "crosshair";
            draw();
            return;
        }

        state.drag = {
            mode: onPriceScale ? "price" : "pan",
            x,
            y,
            offset: state.offset,
            priceShift: state.priceShift,
            priceScale: state.priceScale,
            barWidth,
            plotHeight: mainHeight,
            baseMidpoint: state.layout.baseMidpoint,
            baseRange: state.layout.baseRange,
            anchorRatio: Math.max(0, Math.min(1, (y - plotTop) / mainHeight)),
            anchorPrice: state.layout.maxPrice -
                ((y - plotTop) / mainHeight) * (state.layout.maxPrice - state.layout.minPrice),
            visibleCandles: state.layout.candles
        };
        canvas.setPointerCapture(event.pointerId);
        canvas.style.cursor = "grabbing";
    }

    function onPointerMove(event) {
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        state.hover = { x, y };

        if (state.drag) {
            if (state.drag.mode === "volumeProfile") {
                const { plotLeft, plotWidth, barWidth, start, candles } = state.layout;
                const localIndex = Math.min(candles.length - 1, Math.max(0,
                    Math.floor((x - plotLeft) / barWidth)));
                const candleTime = state.candles[start + localIndex]?.[0];
                if (candleTime && indicators.vp?.move) indicators.vp.move(state.layout, candleTime);
            } else if (state.drag.mode === "pan") {
                const move = Math.round((x - state.drag.x) / state.drag.barWidth);
                state.offset = Math.max(0, Math.min(
                    state.candles.length - state.visible,
                    state.drag.offset + move
                ));
            } else {
                const scale = Math.max(0.5, Math.min(6,
                    state.drag.priceScale * Math.exp((y - state.drag.y) * 0.005)
                ));
                state.priceScale = scale;
                const range = state.drag.baseRange * scale;
                const midpoint = state.drag.anchorPrice +
                    (state.drag.anchorRatio - 0.5) * range;
                state.priceShift = midpoint - state.drag.baseMidpoint;
            }
        }
        draw();
    }

    function endDrag(event) {
        state.drag = null;
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
        canvas.style.cursor = state.hover?.x > canvas.clientWidth - RIGHT ? "ns-resize" : "crosshair";
        indicators.vp?.end?.();
        draw();
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", () => {
        if (!state.drag) {
            state.hover = null;
            draw();
        }
    });
    canvas.addEventListener("wheel", event => {
        if (!state.candles.length) return;
        event.preventDefault();
        state.visible = Math.max(MIN_VISIBLE, Math.min(
            MAX_VISIBLE,
            state.visible + (event.deltaY > 0 ? 15 : -15)
        ));
        state.offset = Math.min(state.offset, Math.max(0, state.candles.length - state.visible));
        draw();
    }, { passive: false });
    canvas.addEventListener("dblclick", () => {
        state.visible = 100;
        state.offset = 0;
        state.priceScale = 1;
        state.priceShift = 0;
        draw();
    });

    showMacdInput?.addEventListener("change", draw);
    showRsiInput?.addEventListener("change", draw);
    showEma1Input?.addEventListener("change", draw);
    showEma2Input?.addEventListener("change", draw);
    showMa1Input?.addEventListener("change", draw);
    showMa2Input?.addEventListener("change", draw);
    window.addEventListener("candleColorsChanged", draw);
    window.addEventListener("mglaccentchange", draw);

    function updateChartWallButton() {
        if (!chartWallButton) return;
        const switchToLight = chartWall !== "light";
        chartWallButton.textContent = switchToLight ? "Wall: Light" : "Wall: Dark";
        chartWallButton.title = switchToLight
            ? "Графикийн дэвсгэрийг цайвар болгох"
            : "Графикийн дэвсгэрийг бараан болгох";
        chartWallButton.setAttribute("aria-label", chartWallButton.title);
        chartWallButton.setAttribute("aria-pressed", String(chartWall === "light"));
    }
    updateChartWallButton();
    chartWallButton?.addEventListener("click", () => {
        chartWall = chartWall === "light" ? "dark" : "light";
        localStorage.setItem(chartWallStorageKey, chartWall);
        document.body.dataset.chartWall = chartWall;
        updateChartWallButton();
        draw();
    });

    tradeActionButtons.forEach(button => {
        button.addEventListener("click", () => {
            selectedTradeAction = button.dataset.action;
            tradeActionButtons.forEach(actionButton => {
                const selected = actionButton === button;
                actionButton.dataset.active = String(selected);
                actionButton.setAttribute("aria-pressed", String(selected));
            });
            updateTradeSettings();
        });
    });
    tradeSideInput?.addEventListener("change", updateTradeSettings);
    [balanceInput, marginInput, leverageInput]
        .filter(input => input)
        .forEach(input => {
            input.addEventListener("input", updateTradeSettings);
        });
    updateTradeSettings();

    applyIndicatorsButton?.addEventListener("click", () => {
        const periods = Object.fromEntries(
            Object.entries(indicatorInputs)
                .filter(([, input]) => input)
                .map(([name, input]) => [name, Number(input.value)])
        );
        if (!Object.values(periods).every(period => Number.isInteger(period) && period >= 1 && period <= 500) ||
            periods.fast >= periods.slow) {
            setStatus("Indicator-ийн үе 1–500 байх ба MACD Fast нь Slow-оос бага байх ёстой.", "error");
            return;
        }
        state.periods = periods;
        calculateIndicators();
        draw();
        setStatus(`${state.symbol} · ${state.market} · ${state.interval} · indicator шинэчлэгдлээ`, "live");
    });

    function syncTimezoneForMarket(market, useDefault = false) {
        if (!timezoneInput) return;
        timezoneInput.hidden = market !== "gold";
        if (market === "gold") {
            if (useDefault || timezoneInput.dataset.selected !== "true") {
                timezoneInput.value = "UTC";
            }
        } else {
            timezoneInput.value = "Asia/Ulaanbaatar";
        }
        state.timezone = timezoneInput.value;
        updateGoldMarketStatus();
    }

    timezoneInput?.addEventListener("change", () => {
        timezoneInput.dataset.selected = "true";
        state.timezone = timezoneInput.value;
        draw();
    });

    window.addEventListener("chart:market-change", event => {
        syncTimezoneForMarket(marketInput.value);
        const market = marketInput.value;
        if ((market === "spot" || market === "futures") &&
            event.detail?.preserveTicker !== true) {
            window.ChartTopMovers?.getTopGainer(market).then(symbol => {
                if (!symbol || marketInput.value !== market) return;
                symbolInput.value = symbol;
                window.dispatchEvent(new CustomEvent("chart:ticker-change", {
                    detail: { ticker: symbol }
                }));
            });
            return;
        }
        loadHistory();
    });
    window.addEventListener("chart:interval-change", () => loadHistory());
    window.addEventListener("chart:ticker-change", () => loadHistory());
    reloadButton?.addEventListener("click", () => loadHistory(false));

    if ("ResizeObserver" in window) {
        new ResizeObserver(draw).observe(canvas.parentElement);
    } else {
        window.addEventListener("resize", draw);
    }

    const initialGoldStatus = goldMarketStatus();
    if (initialGoldStatus.state === "open") {
        marketInput.value = "gold";
        symbolInput.value = "XAUUSD";
        chartControls.ticker?.setSelectedMarket?.(marketInput.value);
        chartControls.ticker?.load?.(marketInput.value);
        syncTimezoneForMarket(marketInput.value, true);
        loadHistory();
    } else {
        marketInput.value = "futures";
        chartControls.ticker?.setSelectedMarket?.(marketInput.value);
        chartControls.ticker?.load?.(marketInput.value);
        syncTimezoneForMarket(marketInput.value, true);
        window.ChartTopMovers?.getTopGainer("futures").then(symbol => {
            if (symbol) {
                symbolInput.value = symbol;
                window.dispatchEvent(new CustomEvent("chart:ticker-change", {
                    detail: { ticker: symbol }
                }));
            } else {
                symbolInput.value = "BTCUSDT";
                loadHistory();
            }
        });
    }
    updateCountdown();
    window.setInterval(updateCountdown, 1000);
})();