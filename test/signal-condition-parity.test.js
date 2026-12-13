import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

const source = readFileSync(
  new URL("../static/js/signal-conditions.js", import.meta.url),
  "utf8",
);
const context = {};
runInNewContext(source, context);
const engine = context.MglSignalConditions;

test("uses flat original-data field names only from server snapshots", () => {
  const result = engine.flattenIndicatorSnapshot({
    symbol: "BTCUSDT",
    macd: { ml1r: "0.25", ml2r: "-0.10" },
    macdPeaks: {
      mtrp: "42100.00",
      pmtrp: "41900.00",
      mpkpmax: "42300.00",
      pmpkpmax: "42000.00",
      mtrpmin: "41800.00",
      pmtrpmin: "41600.00",
    },
  }, [1_700_000_000_000, 42000, 42150, 41950, 42050, 10], {
    market: "spot",
    symbol: "BTCUSDT",
    interval: "1m",
  });

  assert.equal(result.ml1r, 0.25);
  assert.equal(result.mtrp, 42100);
  assert.equal(result.pmtrp, 41900);
  assert.equal(result.mpkpmax, 42300);
  assert.equal(result.pmpkpmax, 42000);
  assert.equal(result.mtrpmin, 41800);
  assert.equal(result.pmtrpmin, 41600);
  assert.equal(result.o0r, 42000);
  assert.equal(Object.hasOwn(result, "macdPeaks.mtrp"), false);
  assert.equal(engine.fields.some((field) => field.value === "mtrp"), true);
  assert.equal(engine.fields.some((field) => field.value === "pmtrp"), true);
  assert.equal(engine.fields.some((field) => field.value === "mpkpmax"), true);
  assert.equal(engine.fields.some((field) => field.value === "pmpkpmax"), true);
  assert.equal(engine.fields.some((field) => field.value === "mtrpmin"), true);
  assert.equal(engine.fields.some((field) => field.value === "pmtrpmin"), true);
  assert.equal(engine.buildSignals, undefined);
  assert.equal(engine.calculateIndicators, undefined);
});

test("migrates prefixed v2 field names to original flat names", () => {
  const config = engine.getDefaultConfig();
  config.rules.LONG.open.conditions = [{
    field: "macd.ml1r",
    operator: ">",
    valueMode: "field",
    rightField: "macd.ml2r",
    connector: null,
  }];
  config.rules.LONG.close.conditions = [{
    field: "ohlc.o0r",
    operator: "<",
    valueMode: "field",
    rightField: "macdPeaks.mtrp",
    connector: null,
  }];

  const normalized = engine.validateConfig(config);
  assert.equal(normalized.rules.LONG.open.conditions[0].field, "ml1r");
  assert.equal(normalized.rules.LONG.open.conditions[0].rightField, "ml2r");
  assert.equal(normalized.rules.LONG.close.conditions[0].field, "o0r");
  assert.equal(normalized.rules.LONG.close.conditions[0].rightField, "mtrp");
});

test("evaluates ready server indicator snapshots without candle reconstruction", () => {
  const config = engine.getDefaultConfig();
  config.rules.LONG.open = {
    enabled: true,
    conditions: [
      { field: "ml1r", operator: ">=", value: 0, connector: null },
      { field: "ml2r", operator: "<=", value: 0, connector: "AND" },
    ],
  };
  config.rules.LONG.close = {
    enabled: true,
    conditions: [
      { field: "ml1r", operator: "<=", value: 0, connector: null },
      { field: "ml2r", operator: ">=", value: 0, connector: "AND" },
    ],
  };
  config.rules.SHORT.open = { enabled: false, conditions: [] };
  config.rules.SHORT.close = { enabled: false, conditions: [] };

  const snapshot = {
    symbol: "BTCUSDT",
    klineCount: 100,
    macd: { ml1r: 0.25, ml2r: -0.10 },
    macdPeaks: { mtrp: 42100, pmtrp: 41900 },
    ohlc: { c0r: 42050 },
  };
  const result = engine.evaluateSnapshotRules(
    config,
    snapshot,
    [1_700_000_000_000, 42000, 42150, 41950, 42050, 10],
    { market: "spot", symbol: "BTCUSDT", interval: "1m" },
  );

  assert.equal(result.LONG.open, true);
  assert.equal(result.LONG.close, false);
  assert.equal(result.row.ml1r, 0.25);
  assert.equal(result.row.mtrp, 42100);
  assert.equal(result.row.c0r, 42050);
});

test("describes each snapshot condition and the exact failing value", () => {
  const config = engine.getDefaultConfig();
  config.rules.LONG.open = {
    enabled: true,
    conditions: [
      { field: "ml1r", operator: ">", value: 0, connector: null },
      { field: "ml2r", operator: "<", value: 0, connector: "AND" },
    ],
  };
  config.rules.SHORT.open = { enabled: false, conditions: [] };

  const result = engine.describeSnapshotRules(
    config,
    { macd: { ml1r: "10.97302043", ml2r: "11.91983941" } },
    [1_700_000_000_000, 42000, 42150, 41950, 42050, 10],
    { market: "spot", symbol: "BTCUSDT", interval: "1m" },
  );

  assert.equal(result.LONG.open.matched, false);
  assert.equal(result.LONG.open.conditions[0].matched, true);
  assert.equal(result.LONG.open.conditions[1].matched, false);
  assert.equal(result.LONG.open.conditions[1].left, "11.91983941");
  assert.equal(result.LONG.open.conditions[1].right, "0");
});

test("saves single or many position mode and defaults legacy configs to single", () => {
  const config = engine.getDefaultConfig();
  assert.equal(config.positionMode, "single");

  config.positionMode = "many";
  const storage = {
    getItem: () => null,
    setItem: () => {},
  };
  const saved = engine.validateConfig(config);
  assert.equal(saved.positionMode, "many");

  const legacy = engine.getDefaultConfig();
  delete legacy.positionMode;
  assert.equal(engine.validateConfig(legacy).positionMode, "single");
});
