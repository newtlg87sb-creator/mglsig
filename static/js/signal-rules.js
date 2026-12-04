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
            signals.push({
                timestamp: current?.[0],
                closePrice: current?.[4],
                direction: this.getSignalDirection(current?.macd || current),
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

