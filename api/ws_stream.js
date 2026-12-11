import {
  _calculateMacdSeries,
  calculateMacdValuesFromArrays,
  calculateMacdPeaks,
  calculateMacdLimits,
  calculateMacdInitialCrosses,
  _getRsiSeries,
  calculateRsiValuesFromArray,
  calculateRsiStates,
  calculateRsiLaststatus,
  calculateRsiTrend,
  calculateRsiAverage,
  calculateOhlcTrackerReport,
  initializeIncrementalIndicatorState,
  updateIncrementalIndicatorState,
} from "./data1.js";

const HISTORY_LIMIT = 1000;

export function buildFullSnapshot(klines, symbol = "UNKNOWN") {
  const [macdLine, macdSignal, macdHist] = _calculateMacdSeries(klines);
  const rsiSeries = _getRsiSeries(klines, 7);

  return {
    symbol,
    klineCount: klines.length,
    macd: calculateMacdValuesFromArrays(macdLine, macdSignal, macdHist),
    macdPeaks: calculateMacdPeaks(klines, 12, 26, 9, macdLine),
    macdLimits: calculateMacdLimits(klines, 12, 26, 9, macdLine, macdSignal),
    macdInitialCrosses: calculateMacdInitialCrosses(klines, 12, 26, 9, macdLine, macdSignal),
    rsi: calculateRsiValuesFromArray(rsiSeries),
    rsiStates: calculateRsiStates(klines, 7, rsiSeries),
    rsiLastStatus: calculateRsiLaststatus(klines, 7, rsiSeries),
    rsiTrend: calculateRsiTrend(klines, 7, rsiSeries),
    rsiAverage: calculateRsiAverage(klines, 7, rsiSeries),
    ohlc: calculateOhlcTrackerReport(klines, symbol),
  };
}

export function createIndicatorStream(initialKlines, symbol = "BTCUSDT") {
  if (!Array.isArray(initialKlines) || initialKlines.length < 20) {
    throw new Error("At least 20 historical klines are required.");
  }

  const klines = initialKlines.slice(-HISTORY_LIMIT);
  const incrementalState = initializeIncrementalIndicatorState(klines, 12, 26, 9, 7);

  return {
    snapshot() {
      return buildFullSnapshot(klines, symbol);
    },
    update(candle) {
      if (!Array.isArray(candle) || candle.length < 6 ||
          !candle.slice(0, 6).every(value => Number.isFinite(Number(value)))) {
        throw new Error("Invalid Binance kline candle.");
      }

      const nextCandle = candle.slice(0, 6).map(Number);
      const lastCandle = klines[klines.length - 1];
      let previousCandle = null;

      if (nextCandle[0] < Number(lastCandle[0])) return null;
      if (nextCandle[0] === Number(lastCandle[0])) {
        klines[klines.length - 1] = nextCandle;
      } else {
        previousCandle = lastCandle;
        klines.push(nextCandle);
        if (klines.length > HISTORY_LIMIT) klines.shift();
      }

      const liveStep = updateIncrementalIndicatorState(
        incrementalState,
        nextCandle,
        previousCandle,
        12,
        26,
        9,
        7
      );

      return {
        type: "live_indicator_update",
        symbol,
        timestamp: nextCandle[0],
        liveStep,
        data: buildFullSnapshot(klines, symbol),
      };
    },
  };
}
