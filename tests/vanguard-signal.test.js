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
  assert.ok(positions.every(position => position.endIndex < candles.length - 1));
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
  assert.ok(openShort.endIndex < candles.length - 1);
  assert.ok(openShort.tpLevels.every(level => level < openShort.entry));
});

test("short signals close on the positive MACD zero cross", () => {
  const shorts = calculateVanguardPositions(createRisingWaveCandles(500))
    .filter(position => position.side === "short");
  const crossedShort = shorts.find(position =>
    position.closed && position.closedReason === "macd_zero_cross"
  );

  assert.ok(crossedShort);
  assert.ok(crossedShort.closedIndex === crossedShort.endIndex);
});

test("long signals close on the negative MACD zero cross", () => {
  const longs = calculateVanguardPositions(createDecliningWaveCandles(500))
    .filter(position => position.side === "long");
  const crossedLong = longs.find(position =>
    position.closed && position.closedReason === "macd_zero_cross"
  );

  assert.ok(crossedLong);
  assert.ok(crossedLong.closedIndex === crossedLong.endIndex);
  assert.ok(crossedLong.tpLevels.every(level => level > crossedLong.entry));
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
