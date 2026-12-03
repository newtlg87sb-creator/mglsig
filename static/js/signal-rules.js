window.MGLSignalRules = Object.freeze({
  getOpenSignal(ohlc) {
    const rawOpen0 = ohlc?.candle_open_0;
    const rawOpen1 = ohlc?.candle_open_1;
    const open0 = rawOpen0 === null || rawOpen0 === undefined || rawOpen0 === ''
      ? NaN
      : Number(rawOpen0);
    const open1 = rawOpen1 === null || rawOpen1 === undefined || rawOpen1 === ''
      ? NaN
      : Number(rawOpen1);

    if (!Number.isFinite(open0) || !Number.isFinite(open1)) {
      return { open0, open1, active: null };
    }
    if (open0 > open1) return { open0, open1, active: 'long' };
    if (open0 < open1) return { open0, open1, active: 'short' };
    return { open0, open1, active: 'none' };
  },
});
