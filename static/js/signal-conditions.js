(function (global) {
  "use strict";

  const STORAGE_KEY = "mglsignal.signal-conditions.v1";
  const MAX_CANDLES = 10_000;
  const MAX_SIGNALS = 100;
  const OPERATORS = [
    { value: ">", label: ">" },
    { value: ">=", label: ">=" },
    { value: "<", label: "<" },
    { value: "<=", label: "<=" },
    { value: "==", label: "=" },
    { value: "!=", label: "≠" },
  ];
  const FIELDS = [];
  const FIELD_MAP = {};

  function addField(value, label, source, offset, slot) {
    const field = { value, label };
    FIELDS.push(field);
    FIELD_MAP[value] = { source, offset, slot };
  }

  for (let offset = 0; offset < 5; offset += 1) {
    const suffix = offset === 0 ? "одоогийн" : `${offset} лааны өмнөх`;
    addField(`macdLine${offset}`, `MACD шугам · ${suffix}`, "macdLine", offset);
    addField(`macdSignal${offset}`, `MACD signal · ${suffix}`, "macdSignal", offset);
    addField(`macdHistogram${offset}`, `MACD histogram · ${suffix}`, "macdHistogram", offset);
    addField(`rsi${offset}`, `RSI · ${suffix}`, "rsi", offset);
    addField(`open${offset}`, `Open · ${suffix}`, "candle", offset, 1);
    addField(`high${offset}`, `High · ${suffix}`, "candle", offset, 2);
    addField(`low${offset}`, `Low · ${suffix}`, "candle", offset, 3);
    addField(`close${offset}`, `Close · ${suffix}`, "candle", offset, 4);
    addField(`volume${offset}`, `Volume · ${suffix}`, "candle", offset, 5);
  }

  const DEFAULT_CONFIG = {
    version: 1,
    indicators: {
      macdFast: 12,
      macdSlow: 26,
      macdSignal: 9,
      rsiPeriod: 14,
    },
    closeOnOpposite: true,
    rules: {
      LONG: {
        enabled: true,
        join: "AND",
        conditions: [
          { field: "macdLine1", operator: ">", value: 0 },
          { field: "macdLine2", operator: "<", value: 0 },
        ],
      },
      SHORT: {
        enabled: true,
        join: "AND",
        conditions: [
          { field: "macdLine1", operator: "<", value: 0 },
          { field: "macdLine2", operator: ">", value: 0 },
        ],
      },
    },
  };

  function getDefaultConfig() {
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  }

  function integerInRange(value, name, minimum, maximum) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < minimum || number > maximum) {
      throw new Error(`${name} ${minimum}-${maximum} бүхэл тоо байх ёстой.`);
    }
    return number;
  }

  function validateConfig(input) {
    if (!input || typeof input !== "object" || input.version !== 1) {
      throw new Error("Нөхцөлийн тохиргооны хувилбар буруу байна.");
    }

    const indicators = input.indicators || {};
    const macdFast = integerInRange(indicators.macdFast, "MACD Fast", 1, 200);
    const macdSlow = integerInRange(indicators.macdSlow, "MACD Slow", 2, 200);
    const macdSignal = integerInRange(indicators.macdSignal, "MACD Signal", 1, 100);
    const rsiPeriod = integerInRange(indicators.rsiPeriod, "RSI Period", 2, 100);
    if (macdFast >= macdSlow) {
      throw new Error("MACD Fast нь Slow-оос бага байх ёстой.");
    }

    const rules = {};
    for (const direction of ["LONG", "SHORT"]) {
      const rule = input.rules?.[direction];
      if (!rule || !["AND", "OR"].includes(rule.join) ||
        typeof rule.enabled !== "boolean" ||
        !Array.isArray(rule.conditions) || rule.conditions.length > 8) {
        throw new Error(`${direction} дүрмийн тохиргоо буруу байна.`);
      }
      const conditions = rule.conditions.map((condition) => {
        if (!condition || typeof condition !== "object" ||
          !Object.prototype.hasOwnProperty.call(FIELD_MAP, condition.field) ||
          !OPERATORS.some((operator) => operator.value === condition.operator)) {
          throw new Error(`${direction} дүрэмд дэмжигдэхгүй нөхцөл байна.`);
        }
        if (condition.value === "" || condition.value === null ||
          condition.value === undefined) {
          throw new Error(`${direction} дүрмийн утга тоо байх ёстой.`);
        }
        const value = Number(condition.value);
        if (!Number.isFinite(value)) {
          throw new Error(`${direction} дүрмийн утга тоо байх ёстой.`);
        }
        return { field: condition.field, operator: condition.operator, value };
      });
      if (rule.enabled && conditions.length === 0) {
        throw new Error(`${direction} дүрэм идэвхтэй бол дор хаяж нэг нөхцөл шаардлагатай.`);
      }
      rules[direction] = {
        enabled: Boolean(rule.enabled),
        join: rule.join,
        conditions,
      };
    }

    if (typeof input.closeOnOpposite !== "boolean") {
      throw new Error("Эсрэг signal-аар хаах тохиргоо буруу байна.");
    }

    return {
      version: 1,
      indicators: { macdFast, macdSlow, macdSignal, rsiPeriod },
      closeOnOpposite: Boolean(input.closeOnOpposite),
      rules,
    };
  }

  function loadConfig(storage) {
    const targetStorage = storage || global.localStorage;
    const stored = targetStorage.getItem(STORAGE_KEY);
    return stored === null ? getDefaultConfig() : validateConfig(JSON.parse(stored));
  }

  function saveConfig(input, storage) {
    const targetStorage = storage || global.localStorage;
    const config = validateConfig(input);
    targetStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    return config;
  }

  function exponentialMovingAverage(values, period) {
    const alpha = 2 / (period + 1);
    return values.map((value, index) => index === 0
      ? value : alpha * value + (1 - alpha) * values[index - 1]);
  }

  function calculateRsi(closes, period) {
    const result = Array(closes.length).fill(null);
    const alpha = 1 / period;
    let averageGain = 0;
    let averageLoss = 0;
    for (let index = 0; index < closes.length; index += 1) {
      const change = index === 0 ? 0 : closes[index] - closes[index - 1];
      const gain = Math.max(change, 0);
      const loss = Math.max(-change, 0);
      averageGain = alpha * gain + (1 - alpha) * averageGain;
      averageLoss = alpha * loss + (1 - alpha) * averageLoss;
      if (index >= period - 1) {
        result[index] = averageLoss === 0
          ? 100
          : 100 - 100 / (1 + averageGain / averageLoss);
      }
    }
    return result;
  }

  function calculateIndicators(candles, parameters) {
    const closes = candles.map((candle) => candle[4]);
    const fast = exponentialMovingAverage(closes, parameters.macdFast);
    const slow = exponentialMovingAverage(closes, parameters.macdSlow);
    const macdLine = fast.map((value, index) => value - slow[index]);
    const macdSignal = exponentialMovingAverage(macdLine, parameters.macdSignal);
    return {
      macdLine,
      macdSignal,
      macdHistogram: macdLine.map((value, index) => value - macdSignal[index]),
      rsi: calculateRsi(closes, parameters.rsiPeriod),
    };
  }

  function fieldValue(field, index, candles, indicators) {
    const definition = FIELD_MAP[field];
    if (!definition) return null;
    const candleIndex = index - definition.offset;
    if (candleIndex < 0) return null;
    if (definition.source === "candle") {
      return candles[candleIndex][definition.slot];
    }
    return indicators[definition.source][candleIndex];
  }

  function compare(left, operator, right) {
    if (left === null || left === undefined || !Number.isFinite(left)) return false;
    switch (operator) {
      case ">": return left > right;
      case ">=": return left >= right;
      case "<": return left < right;
      case "<=": return left <= right;
      case "==": return left === right;
      case "!=": return left !== right;
      default: return false;
    }
  }

  function matchesRule(rule, index, candles, indicators) {
    if (!rule.enabled || rule.conditions.length === 0) return false;
    const outcomes = rule.conditions.map((condition) => compare(
      fieldValue(condition.field, index, candles, indicators),
      condition.operator,
      condition.value,
    ));
    return rule.join === "AND" ? outcomes.every(Boolean) : outcomes.some(Boolean);
  }

  function makeSignal(direction, candle, scope, conditions) {
    return {
      id: `RULE-${scope.market}-${scope.symbol}-${scope.interval}-${candle[0]}`,
      signalType: "condition_rule",
      market: scope.market,
      symbol: scope.symbol,
      direction,
      status: "OPEN",
      openedAt: candle[0],
      closedAt: null,
      entryPrice: candle[4],
      closePrice: null,
      interval: scope.interval,
      pnl: null,
      pnlType: "unrealized",
      entryReason: `${direction} · ${conditions.length} нөхцөл`,
      exitReason: "",
    };
  }

  function keepLatestSignals(signals) {
    const open = signals.filter((signal) => signal.status === "OPEN");
    const closed = signals.filter((signal) => signal.status === "CLOSED");
    const availableClosed = Math.max(0, MAX_SIGNALS - open.length);
    return open.concat(availableClosed ? closed.slice(-availableClosed) : []);
  }

  function buildSignals(rawCandles, inputConfig, scopeInput) {
    const config = validateConfig(inputConfig);
    if (!Array.isArray(rawCandles)) throw new Error("Candle history must be an array.");
    const candles = rawCandles.map((candle) => {
      if (!Array.isArray(candle) || candle.length < 6) {
        throw new Error("Candle history contains an invalid candle.");
      }
      const values = candle.slice(0, 6).map(Number);
      if (!values.every(Number.isFinite) || values[0] <= 0 || values[4] <= 0) {
        throw new Error("Candle history contains invalid values.");
      }
      return values;
    }).slice(-MAX_CANDLES);
    const scope = {
      market: String(scopeInput?.market || "").toLowerCase(),
      symbol: String(scopeInput?.symbol || "").toUpperCase(),
      interval: String(scopeInput?.interval || ""),
    };
    if (!["spot", "futures", "forex"].includes(scope.market) ||
      !scope.symbol || !scope.interval) {
      throw new Error("Market, symbol, and interval are required to build signals.");
    }

    const indicators = calculateIndicators(candles, config.indicators);
    const signals = [];
    let previousLong = false;
    let previousShort = false;

    for (let index = 0; index < candles.length; index += 1) {
      const longMatches = matchesRule(config.rules.LONG, index, candles, indicators);
      const shortMatches = matchesRule(config.rules.SHORT, index, candles, indicators);
      const longTriggered = longMatches && !previousLong;
      const shortTriggered = shortMatches && !previousShort;
      previousLong = longMatches;
      previousShort = shortMatches;
      if (longTriggered === shortTriggered) continue;

      const direction = longTriggered ? "LONG" : "SHORT";
      const candle = candles[index];
      const openSignals = signals.filter((signal) => signal.status === "OPEN");
      if (config.closeOnOpposite) {
        for (const signal of openSignals) {
          if (signal.direction === direction) continue;
          signal.status = "CLOSED";
          signal.closedAt = candle[0];
          signal.closePrice = candle[4];
          signal.pnl = signal.direction === "LONG"
            ? candle[4] - signal.entryPrice
            : signal.entryPrice - candle[4];
          signal.pnlType = "realized";
          signal.exitReason = `Эсрэг ${direction} нөхцөл биелсэн`;
        }
      }
      if (openSignals.some((signal) => signal.direction === direction)) continue;

      const rule = config.rules[direction];
      signals.push(makeSignal(direction, candle, scope, rule.conditions));
    }

    return keepLatestSignals(signals);
  }

  global.MglSignalConditions = {
    storageKey: STORAGE_KEY,
    fields: FIELDS,
    operators: OPERATORS,
    getDefaultConfig,
    validateConfig,
    loadConfig,
    saveConfig,
    buildSignals,
  };
})(typeof window === "undefined" ? globalThis : window);
