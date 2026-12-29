import assert from "node:assert/strict";
import test from "node:test";
import { calculateVanguardPositions, hasActiveVanguardPlan } from "../api/vanguard-signal.js";

function createDecliningWaveCandles(count) {
  return Array.from({ length: count }, (_, index) => {
    const open = 100 - 0.01 * index + 4 * Math.sin(index * 2 * Math.PI / 50);
    const close = 100 - 0.01 * (index + 0.5) + 4 * Math.sin((index + 0.5) * 2 * Math.PI / 50);
    return [index, open, Math.max(open, close), Math.min(open, close), close, 1];
  });
}

function createRisingWaveCandles(count) {
  return Array.from({ length: count }, (_, index) => {
    const open = 100 + 0.02 * index * Math.sin(index * 2 * Math.PI / 50);
    const close = 100 + 0.02 * (index + 0.5) * Math.sin((index + 0.5) * 2 * Math.PI / 50);
    return [index, open, Math.max(open, close), Math.min(open, close), close, 1];
  });
}

test("Vanguard returns long and short signals with directionally correct levels", () => {
  const candles = createDecliningWaveCandles(500);
  const positions = calculateVanguardPositions(candles);
  const longs = positions.filter(position => position.side === "long");
  const shorts = positions.filter(position => position.side === "short");

  assert.ok(longs.length > 0);
  assert.ok(shorts.length > 0);
  assert.ok(longs.every(position =>
    (position.stopLoss === null || position.stopLoss < position.entry) &&
    position.tpLevels.every(level => level > position.entry)
  ));
  assert.ok(shorts.every(position =>
    (position.stopLoss === null || position.stopLoss > position.entry) &&
    position.tpLevels.every(level => level < position.entry)
  ));
});

test("open short signals keep a target inside their negative MACD phase", () => {
  const candles = createDecliningWaveCandles(500);
  const shorts = calculateVanguardPositions(candles)
    .filter(position => position.side === "short");
  const openShort = shorts.find(position => !position.closed);

  assert.ok(openShort);
  assert.ok(openShort.tpLevels.every(level => level < openShort.entry));
});

test("short signals stay open after a positive MACD zero cross", () => {
  const shorts = calculateVanguardPositions(createRisingWaveCandles(500))
    .filter(position => position.side === "short");
  const openShort = shorts.find(position => !position.closed);

  assert.ok(openShort);
  assert.equal(openShort.closed, false);
  assert.equal(openShort.closedReason, null);
});

test("long signals stay open after a negative MACD zero cross", () => {
  const longs = calculateVanguardPositions(createDecliningWaveCandles(500))
    .filter(position => position.side === "long");
  const openLong = longs.find(position => !position.closed);

  assert.ok(openLong);
  assert.equal(openLong.closed, false);
  assert.equal(openLong.closedReason, null);
  assert.ok(openLong.tpLevels.every(level => level > openLong.entry));
});

test("positions close only when open price reaches stop-loss", () => {
  const candles = Array.from({ length: 100 }, (_, index) => {
    const close = index < 30
      ? 100 + index * 2
      : index < 45
        ? 160 - (index - 30) * 2
        : 100;
    const open = index === 46 ? 170 : close;
    return [index, open, Math.max(open, close), Math.min(open, close), close, 1];
  });
  const positions = calculateVanguardPositions(candles);
  const stoppedPositions = positions.filter(position =>
    position.closed && position.closedReason === "stop_loss"
  );

  assert.ok(stoppedPositions.length > 0);
  assert.ok(stoppedPositions.every(position => {
    if (position.side === "short") {
      return position.closedAt > position.stopLoss;
    }
    return position.closedAt < position.stopLoss;
  }));
});

test("Delta membership grants Vanguard access while expiration is enforced", () => {
  const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  assert.equal(hasActiveVanguardPlan({
    membership_type: 'delta',
    membership_expires_at: future,
    membership_types: ['delta'],
    plan_expires_at: { delta: future }
  }), true);

  assert.equal(hasActiveVanguardPlan({
    membership_type: 'delta',
    membership_expires_at: past,
    membership_types: ['delta'],
    plan_expires_at: { delta: past }
  }), false);
});
