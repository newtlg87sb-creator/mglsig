window.MGLSignalRules = Object.freeze({
  getOpenSignal(data) {
    const o0r = data?.o0r === null || data?.o0r === undefined || data?.o0r === ''
      ? NaN
      : Number(data.o0r);
    const o1r = data?.o1r === null || data?.o1r === undefined || data?.o1r === ''
      ? NaN
      : Number(data.o1r);

    if (!Number.isFinite(o0r) || !Number.isFinite(o1r)) {
      return { o0r, o1r, active: null };
    }
    if (o0r > o1r) return { o0r, o1r, active: 'long' };
    if (o0r < o1r) return { o0r, o1r, active: 'short' };
    return { o0r, o1r, active: 'none' };
  },
});
