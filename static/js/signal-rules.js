window.MGLSignalRules = Object.freeze({
    getSignalDirection(data) {
        const ml0u = data?.ml0u === true;
        const ml0d = data?.ml0d === true;

        if (ml0u === ml0d) return null;
        return ml0u ? 'LONG' : 'SHORT';
    },
    getSignal2Direction(data) {
        return this.getSignalDirection(data);
    },
    getHistoricalSignals(candles) {
        if (!Array.isArray(candles)) return [];

        const signals = [];
        for (let index = 1; index < candles.length; index += 1) {
            const current = candles[index];
            const macdValue = candles[index - 1]?.[9];
            const macdLine = macdValue === null || macdValue === undefined || macdValue === ''
                ? NaN
                : Number(macdValue);

            signals.push({
                timestamp: current?.[0],
                closePrice: current?.[4],
                direction: Number.isFinite(macdLine)
                    ? this.getSignalDirection({
                        ml0u: macdLine > 0,
                        ml0d: macdLine < 0,
                    })
                    : null,
            });
        }
        return signals;
    },
    getLiveSignal(message) {
        return {
            timestamp: message?.candle?.[0],
            closePrice: message?.candle?.[4],
            direction: this.getSignalDirection(message?.macd),
        };
    },
});

