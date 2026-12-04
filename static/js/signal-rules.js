function toFiniteNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

function readNumber(data, key) {
    const value = data?.[key] ?? data?.macd?.[key];
    return toFiniteNumber(value);
}

function readFlag(data, key) {
    const value = data?.[key] ?? data?.macd?.[key];
    if (value === true || value === 1) return true;
    return typeof value === 'string' && value.trim().toLowerCase() === 'true';
}

function createPeakState() {
    return {
        previousMacdValue: null,
        macdPeak: null,
        macdTrough: null,
        previousMacdPeak: null,
        previousMacdTrough: null,
        activePeak: null,
        activeTrough: null,
    };
}

function updatePeakState(state, value, price) {
    const previous = state.previousMacdValue ?? 0;
    const point = { macdValue: value, price };

    if (previous >= 0 && value < 0) {
        if (state.activePeak !== null) {
            state.previousMacdPeak = state.macdPeak;
            state.macdPeak = state.activePeak;
        }
        state.activePeak = null;
        state.activeTrough = point;
    } else if (previous <= 0 && value > 0) {
        if (state.activeTrough !== null) {
            state.previousMacdTrough = state.macdTrough;
            state.macdTrough = state.activeTrough;
        }
        state.activeTrough = null;
        state.activePeak = point;
    } else if (value > 0) {
        if (state.activePeak === null || value > state.activePeak.macdValue) {
            state.activePeak = point;
        }
    } else if (value < 0) {
        if (state.activeTrough === null || value < state.activeTrough.macdValue) {
            state.activeTrough = point;
        }
    }

    state.previousMacdValue = value;
}

function getPeakMetrics(state) {
    const round = (value, digits) => Number(value.toFixed(digits));
    return {
        mpk: state.macdPeak ? round(state.macdPeak.macdValue, 8) : 0,
        mpkp: state.macdPeak ? round(state.macdPeak.price, 2) : 0,
        pmpk: state.previousMacdPeak
            ? round(state.previousMacdPeak.macdValue, 8)
            : null,
        mtr: state.macdTrough ? round(state.macdTrough.macdValue, 8) : 0,
        mtrp: state.macdTrough ? round(state.macdTrough.price, 2) : 0,
        pmtr: state.previousMacdTrough
            ? round(state.previousMacdTrough.macdValue, 8)
            : null,
    };
}

function calculateMacdLine(candles) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const closes = candles.map((candle) => toFiniteNumber(candle?.[4]));
    if (closes.some((close) => close === null)) return [];

    const fastAlpha = 2 / (12 + 1);
    const slowAlpha = 2 / (26 + 1);
    let fastEma = closes[0];
    let slowEma = closes[0];
    const macdLine = [0];

    for (let index = 1; index < closes.length; index += 1) {
        fastEma = closes[index] * fastAlpha + fastEma * (1 - fastAlpha);
        slowEma = closes[index] * slowAlpha + slowEma * (1 - slowAlpha);
        macdLine.push(fastEma - slowEma);
    }
    return macdLine;
}

function createSignalState() {
    return {
        lastTimestamp: null,
        activeLongSetupKey: null,
        activeShortSetupKey: null,
        pendingLongSetups: new Set(),
        pendingShortSetups: new Set(),
    };
}

function makeSetupKey(first, second) {
    if (first === null || second === null) return null;
    return `${first.toFixed(8)}|${second.toFixed(8)}`;
}

function evaluateSignal(data, state, timestamp, price) {
    const eventTimestamp = toFiniteNumber(timestamp);
    const tradePrice = toFiniteNumber(price);
    const event = {
        timestamp: eventTimestamp,
        entryPrice: tradePrice,
        exitPrice: tradePrice,
        exits: [],
        entries: [],
    };

    if (eventTimestamp === null || tradePrice === null) return event;
    if (state.lastTimestamp !== null && eventTimestamp <= state.lastTimestamp) return event;
    state.lastTimestamp = eventTimestamp;

    const o0r = readNumber(data, 'o0r');
    const mpk = readNumber(data, 'mpk');
    const pmpk = readNumber(data, 'pmpk');
    const mpkp = readNumber(data, 'mpkp');
    const mtr = readNumber(data, 'mtr');
    const pmtr = readNumber(data, 'pmtr');
    const mtrp = readNumber(data, 'mtrp');

    if (o0r !== null && mtrp !== null && o0r < mtrp) event.exits.push('LONG');
    if (o0r !== null && mpkp !== null && o0r > mpkp) event.exits.push('SHORT');

    const longSetupKey = mpk !== null && pmpk !== null && mpk > pmpk
        ? makeSetupKey(mpk, pmpk)
        : null;
    if (longSetupKey === null) {
        state.activeLongSetupKey = null;
    } else if (longSetupKey !== state.activeLongSetupKey) {
        state.activeLongSetupKey = longSetupKey;
        state.pendingLongSetups.add(longSetupKey);
    }

    const shortSetupKey = mtr !== null && pmtr !== null && mtr < pmtr
        ? makeSetupKey(mtr, pmtr)
        : null;
    if (shortSetupKey === null) {
        state.activeShortSetupKey = null;
    } else if (shortSetupKey !== state.activeShortSetupKey) {
        state.activeShortSetupKey = shortSetupKey;
        state.pendingShortSetups.add(shortSetupKey);
    }

    if (readFlag(data, 'ml0d') && state.pendingLongSetups.size) {
        event.entries.push(...Array(state.pendingLongSetups.size).fill('LONG'));
        state.pendingLongSetups.clear();
    }
    if (readFlag(data, 'ml0u') && state.pendingShortSetups.size) {
        event.entries.push(...Array(state.pendingShortSetups.size).fill('SHORT'));
        state.pendingShortSetups.clear();
    }

    return event;
}

function getSignalDirection(data) {
    const ml0u = readFlag(data, 'ml0u');
    const ml0d = readFlag(data, 'ml0d');
    if (ml0u === ml0d) return null;
    return ml0u ? 'LONG' : 'SHORT';
}

window.MGLSignalRules = Object.freeze({
    createState() {
        return createSignalState();
    },
    getSignalDirection,
    getSignal2Direction: getSignalDirection,
    getHistoricalSignals(candles) {
        if (!Array.isArray(candles) || candles.length < 2) {
            return { events: [], state: createSignalState() };
        }

        const state = createSignalState();
        const peakState = createPeakState();
        const macdLine = calculateMacdLine(candles);
        if (!macdLine.length) return { events: [], state };

        const events = [];
        for (let index = 1; index < candles.length; index += 1) {
            const current = candles[index];
            const closedIndex = index - 1;
            const closedMacd = macdLine[closedIndex];
            const openPrice = toFiniteNumber(candles[closedIndex]?.[1]);
            if (openPrice !== null) updatePeakState(peakState, closedMacd, openPrice);

            const currentOpen = toFiniteNumber(current?.[1]);
            const currentClose = toFiniteNumber(current?.[4]);
            const signal = evaluateSignal({
                ...getPeakMetrics(peakState),
                o0r: currentOpen,
                ml0u: closedMacd > 0,
                ml0d: closedMacd < 0,
            }, state, current?.[0], currentClose);

            if (signal.exits.length || signal.entries.length) events.push(signal);
        }

        return { events, state };
    },
    getLiveSignal(message, state = createSignalState()) {
        return evaluateSignal(
            message,
            state,
            message?.candle?.[0],
            message?.candle?.[4],
        );
    },
});
