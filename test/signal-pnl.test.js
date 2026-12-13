import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

const source = readFileSync(
  new URL("../static/js/signal-pnl.js", import.meta.url),
  "utf8",
);
const context = {};
runInNewContext(source, context);
const calculate = context.MglSignalPnl.calculate;

test("calculates spot PnL from notional and percentage price change", () => {
  assert.equal(calculate({
    market: "spot",
    direction: "LONG",
    entryPrice: 100,
    closePrice: 101,
    positionSize: 10,
    leverage: 1,
  }), 0.1);
  assert.equal(calculate({
    market: "spot",
    direction: "LONG",
    entryPrice: 50_000,
    closePrice: 50_100,
    positionSize: 10,
    leverage: 1,
  }), 0.02);
});

test("calculates futures PnL in both directions with leverage", () => {
  assert.equal(calculate({
    market: "futures",
    direction: "SHORT",
    entryPrice: 100,
    closePrice: 101,
    positionSize: 10,
    leverage: 1,
  }), -0.1);
  assert.equal(calculate({
    market: "futures",
    direction: "LONG",
    entryPrice: 100,
    closePrice: 101,
    positionSize: 10,
    leverage: 2,
  }), 0.2);
});

test("keeps forex PnL in price units", () => {
  assert.equal(calculate({
    market: "forex",
    direction: "LONG",
    entryPrice: 100,
    closePrice: 101,
    positionSize: 0.01,
    leverage: 1,
  }), 1);
});

test("rejects invalid entry prices and position sizes", () => {
  assert.equal(calculate({
    market: "spot",
    direction: "LONG",
    entryPrice: 0,
    closePrice: 101,
    positionSize: 10,
    leverage: 1,
  }), null);
  assert.equal(calculate({
    market: "spot",
    direction: "LONG",
    entryPrice: 100,
    closePrice: 101,
    positionSize: 0,
    leverage: 1,
  }), null);
});
