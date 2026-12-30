import assert from "node:assert/strict";
import test from "node:test";
import {
  addVanguardTakeProfit,
  applyVanguardStopLossClosures,
  calculateVanguardPositions,
  hasActiveVanguardPlan
} from "../api/vanguard-signal.js";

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

test("short signals remain open until price opens above their stop-loss", () => {
  const shorts = calculateVanguardPositions(createRisingWaveCandles(500))
    .filter(position => position.side === "short");
  const openShort = shorts.find(position =>
    !position.closed && Number.isFinite(position.stopLoss)
  );

  assert.ok(openShort);
  assert.notEqual(openShort.closedReason, "macd_zero_cross");
});

test("long signals remain open until price opens below their stop-loss", () => {
  const candles = createDecliningWaveCandles(500);
  const longs = calculateVanguardPositions(candles)
    .filter(position => position.side === "long");
  const closedLong = longs.find(position =>
    position.closed && position.closedReason === "stop_loss"
  );

  assert.ok(closedLong);
});

test("last candle open crossing stop-loss closes the position without moving the box", () => {
  const candles = [
    [0, 105, 106, 104, 105, 1],
    [1, 104, 105, 103, 104, 1],
    [2, 102, 104, 101, 103, 1],
  ];
  const positions = [{
    side: "long",
    entryIndex: 1,
    entry: 104,
    endIndex: 1,
    stopLoss: 102.5,
    closed: false,
  }];

  applyVanguardStopLossClosures(positions, candles);

  assert.equal(positions[0].closed, true);
  assert.equal(positions[0].closedIndex, 2);
  assert.equal(positions[0].closedAt, 102);
  assert.equal(positions[0].endIndex, 1);
});

test("open positions only add MACD-extremum TP levels in their direction", () => {
  const longPosition = {
    side: "long",
    entry: 100,
    closed: false,
    tpLevels: [],
    tpLevelIndices: []
  };
  addVanguardTakeProfit(longPosition, 104, 10);
  addVanguardTakeProfit(longPosition, 102, 8);
  addVanguardTakeProfit(longPosition, 99, 7);

  assert.deepEqual(longPosition.tpLevels, [102, 104]);

  const shortPosition = {
    side: "short",
    entry: 100,
    closed: false,
    tpLevels: [],
    tpLevelIndices: []
  };
  addVanguardTakeProfit(shortPosition, 96, 10);
  addVanguardTakeProfit(shortPosition, 98, 8);
  addVanguardTakeProfit(shortPosition, 101, 7);

  assert.deepEqual(shortPosition.tpLevels, [98, 96]);
});

test("stop-loss closure preserves the position drawing end index", () => {
  const candles = createRisingWaveCandles(500);
  const positions = calculateVanguardPositions(candles);
  const closedPositions = positions.filter(position =>
    position.closed && position.closedReason === "stop_loss"
  );

  assert.ok(closedPositions.length > 0);
  for (const position of closedPositions) {
    assert.ok(position.endIndex < candles.length);
    assert.ok(position.closedIndex >= position.entryIndex);
  }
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
