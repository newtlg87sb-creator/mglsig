import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const source = readFileSync(
  new URL('../static/js/signal-conditions.js', import.meta.url),
  'utf8',
);
const context = {};
runInNewContext(source, context);
const engine = context.MglSignalConditions;

function rule(conditions, enabled = true, join = 'AND') {
  return { enabled, join, conditions };
}

function createConfig() {
  const config = engine.getDefaultConfig();
  config.indicators.rsiPeriod = 2;
  config.rules.LONG = rule([
    { field: 'close0', operator: '>', value: 11 },
    { field: 'volume0', operator: '>=', value: 1 },
  ]);
  config.rules.SHORT = rule([
    { field: 'close0', operator: '<', value: 11 },
  ]);
  return config;
}

function candlesFromCloses(closes) {
  return closes.map((close, index) => [
    1_700_000_000_000 + index * 60_000,
    close,
    close + 1,
    close - 1,
    close,
    1,
  ]);
}

test('validates, saves, and loads the browser signal configuration', () => {
  const config = createConfig();
  const values = new Map();
  const storage = {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };

  engine.saveConfig(config, storage);
  assert.equal(
    JSON.stringify(engine.loadConfig(storage)),
    JSON.stringify(config),
  );

  const invalid = createConfig();
  invalid.rules.LONG.conditions[0].value = '';
  assert.throws(() => engine.validateConfig(invalid), /утга тоо байх ёстой/);
});

test('builds and closes signals from AND/OR rule conditions using candle times', () => {
  const config = createConfig();
  config.rules.LONG.join = 'OR';
  config.rules.LONG.conditions[1] = {
    field: 'rsi0',
    operator: '>=',
    value: 50,
  };
  const candles = candlesFromCloses([12, 13, 10, 12, 10]);
  const signals = engine.buildSignals(candles, config, {
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
  });

  assert.equal(signals.length, 4);
  const firstLong = signals.find((signal) => signal.openedAt === candles[0][0]);
  const latestOpen = signals.find((signal) => signal.status === 'OPEN');
  assert.equal(firstLong.direction, 'LONG');
  assert.equal(firstLong.status, 'CLOSED');
  assert.equal(firstLong.closedAt, candles[2][0]);
  assert.equal(latestOpen.direction, 'SHORT');
});

test('calculates RSI with the backend exponential smoothing and warmup', () => {
  const config = engine.getDefaultConfig();
  config.indicators.rsiPeriod = 2;
  config.rules.LONG = rule([
    { field: 'rsi0', operator: '<', value: 40 },
  ]);
  config.rules.SHORT = rule([], false);
  const candles = candlesFromCloses([10, 11, 10, 12]);
  const signals = engine.buildSignals(candles, config, {
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
  });

  assert.equal(signals.length, 1);
  assert.equal(signals[0].direction, 'LONG');
  assert.equal(signals[0].openedAt, candles[2][0]);
});

test('restores only the latest 100 signals from long candle history', () => {
  const closes = Array.from({ length: 1_000 }, (_, index) =>
    index % 2 === 0 ? 10 : 12
  );
  const signals = engine.buildSignals(
    candlesFromCloses(closes),
    createConfig(),
    { market: 'forex', symbol: 'GOLD', interval: '1m' },
  );

  assert.equal(signals.length, 100);
  assert.equal(signals.filter((signal) => signal.status === 'OPEN').length, 1);
  assert.equal(signals[0].status, 'OPEN');
  assert.ok(signals.every((signal) => signal.symbol === 'GOLD'));
});
