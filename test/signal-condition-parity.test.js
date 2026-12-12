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
