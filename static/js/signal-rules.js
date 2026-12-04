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
        for (let index = 2; index < candles.length; index += 1) {
            const current = candles[index];
            const previousValue = candles[index - 1]?.[9];
            const olderValue = candles[index - 2]?.[9];
            const previous = previousValue === null || previousValue === undefined || previousValue === ''
                ? NaN
                : Number(previousValue);
            const older = olderValue === null || olderValue === undefined || olderValue === ''
                ? NaN
                : Number(olderValue);
            const direction = typeof current?.ml0u === 'boolean' || typeof current?.ml0d === 'boolean'
                ? this.getSignalDirection(current)
                : Number.isFinite(previous) && Number.isFinite(older)
                    ? this.getSignalDirection({
                        ml0u: previous > older,
                        ml0d: previous < older,
                    })
                    : null;

            signals.push({
                timestamp: current?.[0],
                closePrice: current?.[4],
                direction,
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

