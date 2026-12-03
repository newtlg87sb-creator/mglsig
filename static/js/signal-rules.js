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
});
