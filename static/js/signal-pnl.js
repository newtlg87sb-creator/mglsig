(function (global) {
  "use strict";

  function calculate({ market, direction, entryPrice, closePrice, positionSize, leverage }) {
    const entry = Number(entryPrice);
    const close = Number(closePrice);
    if (!Number.isFinite(entry) || entry <= 0 ||
      !Number.isFinite(close) || close <= 0) return null;

    const priceChange = direction === "LONG"
      ? close - entry
      : entry - close;
    if (market !== "spot" && market !== "futures") return priceChange;

    const size = Number(positionSize);
    const multiplier = Number(leverage);
    if (!Number.isFinite(size) || size <= 0 ||
      !Number.isFinite(multiplier) || multiplier <= 0) return null;

    return (priceChange / entry) * size * multiplier;
  }

  global.MglSignalPnl = Object.freeze({ calculate });
})(typeof window === "undefined" ? globalThis : window);
