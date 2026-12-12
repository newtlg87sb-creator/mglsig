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

function rule(conditions, enabled = true) {
  return {
    enabled,
    conditions: conditions.map((condition, index) => ({
      ...condition,
      connector: index === 0 ? null : condition.connector || 'AND',
    })),
  };
}

function createConfig() {
  const config = engine.getDefaultConfig();
  config.indicators.rsiPeriod = 2;
  config.rules.LONG.open = rule([
    { field: 'ohlc.c0r', operator: '>', value: 11 },
    { field: 'ohlc.volume0', operator: '>=', value: 1 },
  ]);
  config.rules.LONG.close = rule([
    { field: 'ohlc.c0r', operator: '<', value: 11 },
  ]);
  config.rules.SHORT.open = rule([
    { field: 'ohlc.c0r', operator: '<', value: 11 },
  ]);
  config.rules.SHORT.close = rule([
    { field: 'ohlc.c0r', operator: '>', value: 11 },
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
  assert.equal(engine.fields.find((field) => field.value === 'macdPeaks.mpkp').displayName, 'mpkp');
  assert.equal(engine.fields.find((field) => field.value === 'rsi.r0r').displayName, 'r0r');
  assert.equal(engine.fields.find((field) => field.value === 'ohlc.c0r').displayName, 'c0r');
  const values = new Map();
  const storage = {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };

  const savedConfig = engine.saveConfig(config, storage);
  assert.equal(
    JSON.stringify(engine.loadConfig(storage)),
    JSON.stringify(savedConfig),
  );
  assert.equal(savedConfig.rules.LONG.open.conditions[0].valueMode, 'value');

  const invalid = createConfig();
  invalid.rules.LONG.open.conditions[0].value = '';
  assert.throws(() => engine.validateConfig(invalid), /утга тоо байх ёстой/);
});

test('migrates existing saved rules without restoring opposite-direction auto-close', () => {
  const legacy = {
    version: 1,
    indicators: { macdFast: 12, macdSlow: 26, macdSignal: 9, rsiPeriod: 14 },
    closeOnOpposite: true,
    rules: {
      LONG: {
        enabled: true,
        join: 'AND',
        conditions: [
          { field: 'macdLine1', operator: '>', value: 0 },
          { field: 'macdLine2', operator: '<', value: 0 },
        ],
      },
      SHORT: {
        enabled: true,
        join: 'AND',
        conditions: [
          { field: 'macdLine1', operator: '<', value: 0 },
          { field: 'macdLine2', operator: '>', value: 0 },
        ],
      },
    },
  };
  const values = new Map([[engine.storageKey, JSON.stringify(legacy)]]);
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };

  const config = engine.loadConfig(storage);
  assert.equal(config.version, 2);
  assert.equal(config.rules.LONG.open.conditions[0].field, 'macd.ml1r');
  assert.equal(config.rules.LONG.close.enabled, false);
  assert.equal(JSON.parse(values.get(engine.storageKey)).version, 2);
});

test('builds and closes signals from AND/OR rule conditions using candle times', () => {
  const config = createConfig();
  config.rules.LONG.open.conditions[0].operator = '==';
  config.rules.LONG.open.conditions[0].value = 12;
  config.rules.LONG.open.conditions[1] = {
    field: 'rsi.r0r',
    operator: '>=',
    value: 50,
    connector: 'OR',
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

test('keeps an open signal when the opposite direction triggers without a close rule', () => {
  const config = engine.getDefaultConfig();
  config.rules.LONG.open = rule([
    { field: 'ohlc.c0r', operator: '>', value: 99 },
  ]);
  config.rules.LONG.close = rule([], false);
  config.rules.SHORT.open = rule([
    { field: 'ohlc.c0r', operator: '<', value: 99 },
  ]);
  config.rules.SHORT.close = rule([], false);

  const signals = engine.buildSignals(candlesFromCloses([100, 98]), config, {
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
  });

  assert.equal(signals.length, 2);
  assert.ok(signals.every((signal) => signal.status === 'OPEN'));
});

test('opens once per rising edge instead of repeatedly for the same constant condition', () => {
  const config = engine.getDefaultConfig();
  config.rules.LONG.open = rule([
    { field: 'macd.ml0r', operator: '>=', value: 0 },
  ]);
  config.rules.LONG.close = rule([], false);
  config.rules.SHORT.open = rule([], false);
  config.rules.SHORT.close = rule([], false);

  const candles = candlesFromCloses([10, 11, 12, 13, 14]);
  const signals = engine.buildSignals(candles, config, {
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
  });

  assert.equal(signals.length, 1);
  assert.equal(signals[0].direction, 'LONG');
  assert.equal(signals[0].openedAt, candles[0][0]);
});

test('evaluates MACD, RSI, OHLC, boolean, and text data fields', () => {
  const config = engine.getDefaultConfig();
  config.rules.LONG.open = rule([
    { field: 'symbol', operator: '==', value: 'BTCUSDT' },
    { field: 'ohlc.o_u', operator: '==', value: true, connector: 'AND' },
    { field: 'macdPeaks.mpk', operator: '==', value: 0, connector: 'AND' },
    { field: 'rsi.rls', operator: '==', value: 'None', connector: 'AND' },
  ]);
  config.rules.LONG.close = rule([], false);
  config.rules.SHORT.open = rule([], false);
  config.rules.SHORT.close = rule([], false);

  const candles = candlesFromCloses([10, 11, 12, 13]);
  const signals = engine.buildSignals(candles, config, {
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
  });

  assert.equal(signals.length, 1);
  assert.equal(signals[0].openedAt, candles[3][0]);
});

test('compares one numeric data field with another and rejects incompatible field types', () => {
  const config = engine.getDefaultConfig();
  config.rules.LONG.open = rule([
    {
      field: 'macd.ml0r',
      operator: '>',
      valueMode: 'field',
      rightField: 'macd.ml1r',
    },
  ]);
  config.rules.LONG.close = rule([], false);
  config.rules.SHORT.open = rule([], false);
  config.rules.SHORT.close = rule([], false);
  const candles = candlesFromCloses([10, 11]);
  const signals = engine.buildSignals(candles, config, {
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
  });

  assert.equal(signals.length, 1);
  assert.equal(signals[0].openedAt, candles[1][0]);

  const invalid = createConfig();
  invalid.rules.LONG.open.conditions[0] = {
    field: 'macd.ml0r',
    operator: '>',
    valueMode: 'field',
    rightField: 'macd.mlsu',
    connector: null,
  };
  assert.throws(() => engine.validateConfig(invalid), /дэмжигдэхгүй нөхцөл/);
});

test('calculates RSI with the backend exponential smoothing and warmup', () => {
  const config = engine.getDefaultConfig();
  config.indicators.rsiPeriod = 2;
  config.rules.LONG.open = rule([
    { field: 'rsi.r0r', operator: '<', value: 40 },
  ]);
  config.rules.LONG.close = rule([], false);
  config.rules.SHORT.open = rule([], false);
  config.rules.SHORT.close = rule([], false);
  const candles = candlesFromCloses([10, 11, 10, 12, 10, 11, 9]);
  const signals = engine.buildSignals(candles, config, {
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
  });

  assert.equal(signals.length, 1);
  assert.equal(signals[0].direction, 'LONG');
  assert.equal(signals[0].openedAt, candles[6][0]);
});

test('makes computed MACD crossover booleans available to rule conditions', () => {
  const config = engine.getDefaultConfig();
  config.indicators.macdFast = 1;
  config.indicators.macdSlow = 2;
  config.indicators.macdSignal = 2;
  config.rules.LONG.open = rule([
    { field: 'macd.mlsuc', operator: '==', value: true },
  ]);
  config.rules.LONG.close = rule([], false);
  config.rules.SHORT.open = rule([], false);
  config.rules.SHORT.close = rule([], false);
  const candles = candlesFromCloses([10, 11, 10, 12]);
  const signals = engine.buildSignals(candles, config, {
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
  });

  assert.equal(signals.length, 1);
  assert.equal(signals[0].openedAt, candles[1][0]);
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
