import assert from "node:assert/strict";
import test from "node:test";
import { calculateTradeSignalHistory } from "./data1.js";

function makeKlines(opens) {
    const closes = [100, 110, 100, 90, 100, 110, 100, 95, 110, 100, 105, 100];
    return closes.map((close, index) => [
        index,
        opens[index] ?? close,
        Math.max(close, opens[index] ?? close),
        Math.min(close, opens[index] ?? close),
        close,
        1
    ]);
}

test("signals a higher trough LONG entry and exits below the latest peak price", () => {
    const opens = [100, 110, 100, 90, 100, 130, 100, 100, 120, 125, 110, 125];
    const signals = calculateTradeSignalHistory(makeKlines(opens), 1, 2, 1);

    assert.deepEqual(
        signals.map(({ timestamp, type }) => [timestamp, type]),
        [[9, "LONG_ENTRY"], [10, "LONG_EXIT"], [11, "LONG_ENTRY"]]
    );
});

test("signals a lower peak SHORT entry and exits above the latest trough price", () => {
    const opens = [100, 110, 100, 100, 100, 130, 100, 90, 120, 100, 110, 110];
    const signals = calculateTradeSignalHistory(makeKlines(opens), 1, 2, 1);

    assert.deepEqual(
        signals.map(({ timestamp, type }) => [timestamp, type]),
        [[10, "SHORT_ENTRY"], [11, "SHORT_EXIT"]]
    );
});
