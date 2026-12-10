import assert from "node:assert/strict";
import test from "node:test";
import { createIndicatorStream } from "../static/js/ws_stream.js";

function makeKlines(count) {
  const start = Date.UTC(2026, 0, 1);
  return Array.from({ length: count }, (_, index) => {
    const close = 100 + index * 0.05 + Math.sin(index / 3) * 5;
    return [
      start + index * 60_000,
      close - 0.2,
      close + 0.5,
      close - 0.5,
      close,
      100 + index,
    ];
  });
}

test("initial snapshot includes data1.js indicator groups", () => {
  const stream = createIndicatorStream(makeKlines(120), "BTCUSDT");
  const snapshot = stream.snapshot();

  assert.equal(snapshot.symbol, "BTCUSDT");
  assert.equal(snapshot.klineCount, 120);
  assert.ok(snapshot.macd.ml0r);
  assert.ok(snapshot.macdPeaks.mpkp !== undefined);
  assert.ok(snapshot.macdLimits);
  assert.ok(snapshot.macdInitialCrosses);
  assert.ok(snapshot.rsi.r0r);
  assert.ok(snapshot.rsiStates);
  assert.ok(snapshot.rsiLastStatus.rls);
  assert.ok(snapshot.rsiTrend.rtr);
  assert.ok(snapshot.rsiAverage);
  assert.ok(snapshot.ohlc.o0r);
});

test("live candle updates indicators and ignores stale candles", () => {
  const klines = makeKlines(120);
  const stream = createIndicatorStream(klines, "BTCUSDT");
  const last = klines[klines.length - 1];
  const updatedCurrent = [...last];
  updatedCurrent[4] += 0.25;

  const currentResult = stream.update(updatedCurrent);
  assert.equal(currentResult.type, "live_indicator_update");
  assert.equal(currentResult.data.klineCount, 120);
  assert.equal(currentResult.timestamp, last[0]);
  assert.ok(currentResult.liveStep.macd_line !== undefined);

  const nextOpen = updatedCurrent[4];
  const next = [last[0] + 60_000, nextOpen, nextOpen + 0.5, nextOpen - 0.5, nextOpen + 0.1, 200];
  const nextResult = stream.update(next);
  assert.equal(nextResult.data.klineCount, 121);
  assert.equal(nextResult.timestamp, next[0]);
  assert.equal(stream.update(last), null);
});
