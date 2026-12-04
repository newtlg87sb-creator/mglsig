window.MGLSignalRules = Object.freeze({
    getSignalDirection(data) {
        if (!data || typeof data !== 'object') return null;

        // Хэрэв payload дотор nested байвал дэмжинэ, үндсэн нь шууд data.ml0u / data.ml0d
        const src = (data.macd && typeof data.macd === 'object') ? data.macd : data;
        const ml0u = src.ml0u === true;
        const ml0d = src.ml0d === true;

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
            const prev = candles[index - 1];
            const current = candles[index];

            // Хэрэв түүхэн лаа объект хэлбэрээр бэлэн ml0u/ml0d-тэй ирсэн бол шууд авна
            const direction = (prev && typeof prev === 'object' && !Array.isArray(prev))
                ? this.getSignalDirection(prev)
                : null;

            signals.push({
                timestamp: Array.isArray(current) ? current[0] : current?.timestamp,
                closePrice: Array.isArray(current) ? current[4] : current?.closePrice,
                direction,
            });
        }
        return signals;
    },

    getLiveSignal(message) {
        const lastCandle = Array.isArray(message?.candle)
            ? message.candle
            : (Array.isArray(message?.candles) ? message.candles[message.candles.length - 1] : null);

        return {
            timestamp: lastCandle?.[0] ?? null,
            closePrice: lastCandle?.[4] ?? null,
            // message.macd биш шууд VPS-ээс ирсэн message.ml0u / message.ml0d-ийг уншина
            direction: this.getSignalDirection(message),
        };
    },
});