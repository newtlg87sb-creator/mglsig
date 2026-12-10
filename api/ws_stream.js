// Жишээ: api/data.js дотроос функцүүдээ импортлох (ES module эсвэл CommonJS-д тохируулна)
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
} from "./api/data.js";

function buildFullSnapshot(klines, symbol = "UNKNOWN") {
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

function connectIndicatorStream(wsUrl, klines10k, symbol = "BTCUSDT") {
  let klines = klines10k.slice(-10000);
  let incState = initializeIncrementalIndicatorState(klines, 12, 26, 9, 7);

  // Browser бол: new WebSocket(wsUrl); Node.js бол: new WebSocket(wsUrl) ("ws" сангаас)
  const ws = new WebSocket(wsUrl);

  ws.addEventListener("open", () => {
    // 10,000 лаан дээр тооцоолсон эхний бэлэн датаг илгээх
    ws.send(
      JSON.stringify({
        type: "initial_10k_indicators",
        data: buildFullSnapshot(klines, symbol),
      })
    );
  });

  ws.addEventListener("message", (event) => {
    const incoming = JSON.parse(event.data);

    // Гаднаас эсвэл биржээс шинэ live kline ирсэн үед
    if (incoming && incoming.type === "kline" && Array.isArray(incoming.candle)) {
      const candle = incoming.candle;
      const lastCandle = klines[klines.length - 1];
      let previousCandle = null;

      if (Number(candle[0]) === Number(lastCandle[0])) {
        klines[klines.length - 1] = candle;
      } else if (Number(candle[0]) > Number(lastCandle[0])) {
        previousCandle = lastCandle;
        klines.push(candle);
        if (klines.length > 10000) {
          klines.shift();
        }
      } else {
        return;
      }

      const liveStep = updateIncrementalIndicatorState(
        incState,
        candle,
        previousCandle,
        12,
        26,
        9,
        7
      );

      ws.send(
        JSON.stringify({
          type: "live_indicator_update",
          symbol,
          timestamp: Number(candle[0]),
          liveStep,
          ohlc: calculateOhlcTrackerReport(klines, symbol),
        })
      );
    }
  });

  ws.addEventListener("close", () => {
    // Шаардлагатай бол энд reconnect логик залгана
  });

  return ws;
}