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

test("uses flat original-data field names in indicator rows", () => {
  const candles = Array.from({ length: 100 }, (_, index) => [
    1_700_000_000_000 + index * 60_000,
    100 + (index % 10),
    102 + (index % 10),
    98 + (index % 10),
    100 + (index % 10),
    10,
  ]);
  const rows = engine.calculateIndicators(candles, {
    macdFast: 12,
    macdSlow: 26,
    macdSignal: 9,
    rsiPeriod: 7,
  }, { market: "spot", symbol: "BTCUSDT", interval: "1m" });
  const latest = rows.at(-1);

  assert.equal(Object.hasOwn(latest, "ml1r"), true);
  assert.equal(Object.hasOwn(latest, "mtrp"), true);
  assert.equal(Object.hasOwn(latest, "pmtrp"), true);
  assert.equal(Object.hasOwn(latest, "o0r"), true);
  assert.equal(Object.hasOwn(latest, "macdPeaks.mtrp"), false);
  assert.equal(engine.fields.some((field) => field.value === "mtrp"), true);
  assert.equal(engine.fields.some((field) => field.value === "pmtrp"), true);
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
