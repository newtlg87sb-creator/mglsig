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

test("open short signals add targets on each lower MACD trough", () => {
  const candles = createDecliningWaveCandles(500);
  const shorts = calculateVanguardPositions(candles)
    .filter(position => position.side === "short");
  const extendedShort = shorts.find(position => !position.closed && position.tpLevels.length > 1);

  assert.ok(extendedShort);
  assert.ok(extendedShort.endIndex < candles.length - 1);
  assert.ok(extendedShort.tpLevels.every((level, index, levels) =>
    index === 0 || level < levels[index - 1]
  ));
});

test("short signals close when price opens above their stop-loss", () => {
  const shorts = calculateVanguardPositions(createRisingWaveCandles(500))
    .filter(position => position.side === "short");
  const stoppedShort = shorts.find(position => position.closed && Number.isFinite(position.stopLoss));

  assert.ok(stoppedShort);
  assert.ok(stoppedShort.closedAt > stoppedShort.stopLoss);
  assert.ok(stoppedShort.endIndex <= stoppedShort.closedIndex);
});

test("TP levels expose their exact local candle indices", () => {
  const candles = createDecliningWaveCandles(500);
  const positions = calculateVanguardPositions(candles);

  assert.ok(positions.some(position =>
    position.tpLevels.length === position.tpLevelIndices.length &&
    position.tpLevelIndices.every(index => Number.isInteger(index) && index >= position.entryIndex)
  ));
});

test("open positions expose a MACD phase end for horizontal TP/SL lines", () => {
  const positions = calculateVanguardPositions(createDecliningWaveCandles(500));
  const openPositions = positions.filter(position => !position.closed);

  assert.ok(openPositions.length > 0);
  assert.ok(openPositions.every(position =>
    Number.isInteger(position.phaseEndIndex) &&
    position.phaseEndIndex >= position.entryIndex
  ));
});

test("TP levels have phase-specific end indices", () => {
  const positions = calculateVanguardPositions(createDecliningWaveCandles(500));

  assert.ok(positions.every(position =>
    position.tpLevels.length === position.tpLevelIndices.length &&
    position.tpLevels.length === position.tpLevelEndIndices.length
  ));
  assert.ok(positions.every(position =>
    position.tpLevelEndIndices.every(index =>
      Number.isInteger(index) && index >= position.entryIndex
    )
  ));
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
