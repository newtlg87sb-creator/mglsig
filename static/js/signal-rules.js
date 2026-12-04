window.MGLSignalRules = Object.freeze({
    getOpenSignal(data) {
    const ml1r = data?.ml1r === null || data?.ml1r === undefined || data?.ml1r === ''
        ? NaN
        : Number(data.ml1r);
    const ml2r = data?.ml2r === null || data?.ml2r === undefined || data?.ml2r === ''
        ? NaN
        : Number(data.ml2r);

    if (!Number.isFinite(ml1r) || !Number.isFinite(ml2r)) {
        return { ml1r, ml2r, active: null };
    }
    if (ml1r > ml2r) return { ml1r, ml2r, active: 'long' };
    if (ml1r < ml2r) return { ml1r, ml2r, active: 'short' };
    return { ml1r, ml2r, active: 'none' };
    },
    getSignalDirection(data) {
        const { active } = this.getOpenSignal(data);
        if (active === 'long') return 'LONG';
        if (active === 'short') return 'SHORT';
        return null;
    },
    getHistoricalSignals(candles) {
        if (!Array.isArray(candles)) return [];

        const signals = [];
        for (let index = 2; index < candles.length; index += 1) {
            const current = candles[index];
            signals.push({
                timestamp: current?.[0],
                closePrice: current?.[4],
                direction: this.getSignalDirection({
                    ml1r: candles[index - 1]?.[9],
                    ml2r: candles[index - 2]?.[9],
                }),
            });
        }
        return signals;
    },
    getLiveSignal(message) {
        return {
            timestamp: message?.candle?.[0],
            closePrice: message?.candle?.[4],
            direction: this.getSignalDirection({
                ml1r: message?.macd?.ml1r,
                ml2r: message?.macd?.ml2r,
            }),
        };
    },
});