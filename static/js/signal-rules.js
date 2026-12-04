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
        for (const current of candles) {
            const hasSignalFlags =
                typeof current?.ml0u === 'boolean' ||
                typeof current?.ml0d === 'boolean';
            const macd = current?.[8] === null || current?.[8] === undefined || current?.[8] === ''
                ? NaN
                : Number(current[8]);
            const signalLine = current?.[9] === null || current?.[9] === undefined || current?.[9] === ''
                ? NaN
                : Number(current[9]);
            const direction = hasSignalFlags
                ? this.getSignalDirection(current)
                : this.getSignalDirection({
                    ml0u: Number.isFinite(macd) && Number.isFinite(signalLine) && macd > signalLine,
                    ml0d: Number.isFinite(macd) && Number.isFinite(signalLine) && macd < signalLine,
                });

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

