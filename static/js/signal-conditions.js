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
  const FIELD_MAP = Object.create(null);

  function addField(value, label, type, category) {
    const displayName = value.includes(".")
      ? value.slice(value.lastIndexOf(".") + 1)
      : value;
    const field = { value, label, type, category, displayName };
    FIELDS.push(field);
    FIELD_MAP[value] = field;
  }

  for (let offset = 0; offset < 5; offset += 1) {
    const suffix = offset === 0 ? "одоогийн" : `${offset} лааны өмнөх`;
    addField(`ml${offset}r`, `MACD шугам · ${suffix}`, "number", "MACD");
    addField(`ms${offset}r`, `MACD signal · ${suffix}`, "number", "MACD");
    addField(`mh${offset}r`, `MACD histogram · ${suffix}`, "number", "MACD");
    addField(`r${offset}r`, `RSI · ${suffix}`, "number", "RSI");
    addField(`o${offset}r`, `Open · ${suffix}`, "number", "OHLC");
    addField(`h${offset}r`, `High · ${suffix}`, "number", "OHLC");
    addField(`l${offset}r`, `Low · ${suffix}`, "number", "OHLC");
    addField(`c${offset}r`, `Close · ${suffix}`, "number", "OHLC");
    addField(`volume${offset}`, `Volume · ${suffix}`, "number", "OHLC");
  }

  for (const [field, label] of [
    ["mlu", "MACD шугам өссөн"],
    ["mld", "MACD шугам буурсан"],
    ["ml0u", "MACD шугам эерэг"],
    ["ml0d", "MACD шугам сөрөг"],
    ["mlsu", "MACD шугам signal-аас дээгүүр"],
    ["mlsd", "MACD шугам signal-аас доогуур"],
    ["mlsuc", "MACD signal дээш огтолсон"],
    ["mlsdc", "MACD signal доош огтолсон"],
  ]) addField(field, label, "boolean", "MACD төлөв");

  for (const [field, label] of [
    ["mpk", "Сүүлд баталгаажсан MACD оргил"],
    ["mpkp", "Сүүлд баталгаажсан оргилын үнэ"],
    ["pmpk", "Өмнөх MACD оргил"],
    ["pmpkp", "Өмнөх оргилын үнэ"],
    ["mtr", "Сүүлд баталгаажсан MACD ёроол"],
    ["mtrp", "Сүүлд баталгаажсан ёроолын үнэ"],
    ["pmtr", "Өмнөх MACD ёроол"],
    ["pmtrp", "Өмнөх ёроолын үнэ"],
    ["mlpk", "Идэвхтэй MACD оргил"],
    ["mlpkp", "Идэвхтэй оргилын үнэ"],
    ["mltr", "Идэвхтэй MACD ёроол"],
    ["mltrp", "Идэвхтэй ёроолын үнэ"],
    ["mav", "MACD оргил/ёроолын дундаж"],
    ["mul", "MACD өсөх хязгаар"],
    ["mdl", "MACD буурах хязгаар"],
    ["mulcl", "MACD өсөх огтлолын утга"],
    ["mdlcl", "MACD буурах огтлолын утга"],
    ["mlup", "MACD тэгийг дээш огтолсон үнэ"],
    ["mldp", "MACD тэгийг доош огтолсон үнэ"],
    ["msup", "Signal тэгийг дээш огтолсон үнэ"],
    ["msdp", "Signal тэгийг доош огтолсон үнэ"],
    ["ravs", "RSI-ийн дундаж үнэ"],
  ]) {
    addField(field, label, "number", field.startsWith("rsi.") ? "RSI" : "MACD");
  }

  for (const [field, label] of [
    ["c3u", "RSI 30-ыг дээш огтолсон эсэх"],
    ["c7u", "RSI 70-ыг дээш огтолсон эсэх"],
    ["c3d", "RSI 30-ыг доош огтолсон эсэх"],
    ["c7d", "RSI 70-ыг доош огтолсон эсэх"],
    ["rls", "RSI сүүлийн төлөв"],
    ["rtr", "RSI тренд"],
  ]) addField(field, label, "string", "RSI төлөв");

  for (const [field, label] of [
    ["s30u0", "RSI 30 дээш · сүүлийн үнэ"],
    ["s30u1", "RSI 30 дээш · өмнөх үнэ"],
    ["s30d0", "RSI 30 доош · сүүлийн үнэ"],
    ["s30d1", "RSI 30 доош · өмнөх үнэ"],
    ["s70u0", "RSI 70 дээш · сүүлийн үнэ"],
    ["s70u1", "RSI 70 дээш · өмнөх үнэ"],
    ["s70d0", "RSI 70 доош · сүүлийн үнэ"],
    ["s70d1", "RSI 70 доош · өмнөх үнэ"],
    ["mino", "Сүүлийн 4 лааны хамгийн бага Open"],
    ["maxo", "Сүүлийн 4 лааны хамгийн их Open"],
    ["minc", "Сүүлийн 4 лааны хамгийн бага Close"],
    ["maxc", "Сүүлийн 4 лааны хамгийн их Close"],
    ["maxh", "Сүүлийн 4 лааны хамгийн их High"],
    ["minl", "Сүүлийн 4 лааны хамгийн бага Low"],
  ]) {
    addField(field, label, "number", field.startsWith("rsi") ? "RSI" : "OHLC");
  }
  addField("symbol", "Symbol", "string", "OHLC");

  for (const [field, label] of [
    ["o_u", "Open өссөн"],
    ["o_d", "Open буурсан"],
  ]) addField(field, label, "boolean", "OHLC төлөв");

  addField("symbol", "Symbol", "string", "Ерөнхий");
  addField("timestamp", "Candle timestamp", "number", "Ерөнхий");
  addField("klineCount", "Түүхэн лааны тоо", "number", "Ерөнхий");
  addField("market", "Market", "string", "Ерөнхий");
  addField("interval", "Timeframe", "string", "Ерөнхий");

  const DEFAULT_CONFIG = {
    version: 2,
    indicators: {
      macdFast: 12,
      macdSlow: 26,
      macdSignal: 9,
      rsiPeriod: 7,
    },
    rules: {
      LONG: {
        open: {
          enabled: true,
          conditions: [
            { field: "ml1r", operator: ">", value: 0, connector: null },
            { field: "ml2r", operator: "<", value: 0, connector: "AND" },
          ],
        },
        close: { enabled: false, conditions: [] },
      },
      SHORT: {
        open: {
          enabled: true,
          conditions: [
            { field: "ml1r", operator: "<", value: 0, connector: null },
            { field: "ml2r", operator: ">", value: 0, connector: "AND" },
          ],
        },
        close: { enabled: false, conditions: [] },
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

  function migrateField(field) {
    const aliases = {
      macdLine: "ml",
      macdSignal: "ms",
      macdHistogram: "mh",
      rsi: "r",
      open: "o",
      high: "h",
      low: "l",
      close: "c",
      volume: "volume",
    };
    for (const [oldName, newName] of Object.entries(aliases)) {
      if (field.startsWith(oldName)) {
        return `${newName}${field.slice(oldName.length)}${oldName === "volume" ? "" : "r"}`;
      }
    }
    return field;
  }

  function migrateConfig(input) {
    if (!input || typeof input !== "object") {
      throw new Error("Нөхцөлийн тохиргооны хувилбар буруу байна.");
    }
    if (input.version === 2) {
      const normalized = JSON.parse(JSON.stringify(input));
      const normalizeField = (field) => {
        if (typeof field !== "string") return field;
        for (const prefix of [
          "macd.",
          "macdPeaks.",
          "macdLimits.",
          "macdInitialCrosses.",
          "rsi.",
          "rsiStates.",
          "ohlc.",
        ]) {
          if (field.startsWith(prefix)) return field.slice(prefix.length);
        }
        return field;
      };
      for (const direction of ["LONG", "SHORT"]) {
        for (const action of ["open", "close"]) {
          const rule = normalized.rules?.[direction]?.[action];
          if (!rule || !Array.isArray(rule.conditions)) continue;
          rule.conditions.forEach((condition) => {
            condition.field = normalizeField(condition.field);
            if (condition.valueMode === "field") {
              condition.rightField = normalizeField(condition.rightField);
            }
          });
        }
      }
      return normalized;
    }
    if (input.version !== 1) {
      throw new Error("Нөхцөлийн тохиргооны хувилбар буруу байна.");
    }
    const rules = {};
    for (const direction of ["LONG", "SHORT"]) {
      const oldRule = input.rules?.[direction];
      if (!oldRule || !Array.isArray(oldRule.conditions)) {
        throw new Error(`${direction} дүрмийн тохиргоо буруу байна.`);
      }
      rules[direction] = {
        open: {
          enabled: oldRule.enabled,
          conditions: oldRule.conditions.map((condition, index) => ({
            ...condition,
            field: migrateField(condition.field),
            connector: index === 0 ? null : oldRule.join,
          })),
        },
        close: { enabled: false, conditions: [] },
      };
    }
    return { version: 2, indicators: input.indicators, rules };
  }

  function operatorsForField(field) {
    const definition = FIELD_MAP[field];
    return definition?.type === "number"
      ? OPERATORS
      : OPERATORS.filter((operator) => operator.value === "==" || operator.value === "!=");
  }

  function validateConfig(rawInput) {
    const input = migrateConfig(rawInput);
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
      const directionRules = input.rules?.[direction];
      if (!directionRules) throw new Error(`${direction} дүрмийн тохиргоо буруу байна.`);
      rules[direction] = {};
      for (const action of ["open", "close"]) {
        const rule = directionRules[action];
        if (!rule || typeof rule.enabled !== "boolean" ||
          !Array.isArray(rule.conditions) || rule.conditions.length > 8) {
          throw new Error(`${direction} ${action} дүрмийн тохиргоо буруу байна.`);
        }
        const conditions = rule.conditions.map((condition, index) => {
          const definition = condition && FIELD_MAP[condition.field];
          const valueMode = condition?.valueMode ?? "value";
          const rightDefinition = valueMode === "field"
            ? FIELD_MAP[condition?.rightField] : null;
          const validOperators = operatorsForField(condition?.field);
          if (!condition || typeof condition !== "object" || !definition ||
            !["value", "field"].includes(valueMode) ||
            (valueMode === "field" &&
              (!rightDefinition || rightDefinition.type !== definition.type)) ||
            !validOperators.some((operator) => operator.value === condition.operator) ||
            (index === 0 && condition.connector !== null &&
              condition.connector !== undefined) ||
            (index > 0 && !["AND", "OR"].includes(condition.connector))) {
            throw new Error(`${direction} ${action} дүрэмд дэмжигдэхгүй нөхцөл байна.`);
          }

          if (valueMode === "field") {
            return {
              field: condition.field,
              operator: condition.operator,
              valueMode,
              rightField: condition.rightField,
              connector: index === 0 ? null : condition.connector,
            };
          }

          let value;
          if (definition.type === "number") {
            if (condition.value === "" || condition.value === null ||
              condition.value === undefined) {
              throw new Error(`${direction} ${action} утга тоо байх ёстой.`);
            }
            value = Number(condition.value);
            if (!Number.isFinite(value)) {
              throw new Error(`${direction} ${action} утга тоо байх ёстой.`);
            }
          } else if (definition.type === "boolean") {
            if (typeof condition.value !== "boolean") {
              throw new Error(`${direction} ${action} утга true эсвэл false байх ёстой.`);
            }
            value = condition.value;
          } else {
            if (typeof condition.value !== "string" || !condition.value.trim()) {
              throw new Error(`${direction} ${action} утга текст байх ёстой.`);
            }
            value = condition.value.trim();
          }

          return {
            field: condition.field,
            operator: condition.operator,
            valueMode,
            value,
            connector: index === 0 ? null : condition.connector,
          };
        });
        if (rule.enabled && conditions.length === 0) {
          throw new Error(`${direction} ${action} дүрэм идэвхтэй бол дор хаяж нэг нөхцөл шаардлагатай.`);
        }
        rules[direction][action] = { enabled: rule.enabled, conditions };
      }
    }

    return {
      version: 2,
      indicators: { macdFast, macdSlow, macdSignal, rsiPeriod },
      rules,
    };
  }

  function loadConfig(storage) {
    const targetStorage = storage || global.localStorage;
    const stored = targetStorage.getItem(STORAGE_KEY);
    if (stored === null) return getDefaultConfig();
    const input = JSON.parse(stored);
    const config = validateConfig(input);
    if (input.version !== config.version) {
      targetStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    }
    return config;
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
      averageGain = alpha * Math.max(change, 0) + (1 - alpha) * averageGain;
      averageLoss = alpha * Math.max(-change, 0) + (1 - alpha) * averageLoss;
      if (index >= period - 1) {
        result[index] = averageLoss === 0
          ? 100
          : 100 - 100 / (1 + averageGain / averageLoss);
      }
    }
    return result;
  }

  function rounded(value, digits) {
    return value === null || value === undefined
      ? null : Number(value.toFixed(digits));
  }

  function set(row, key, value, digits) {
    row[key] = typeof value === "number" && Number.isFinite(value)
      ? rounded(value, digits) : value ?? null;
  }

  function rsiCross(previous, current) {
    if (previous === null || current === null) return null;
    if (previous <= 30 && current > 30) return "30U";
    if (previous >= 30 && current < 30) return "30D";
    if (previous <= 50 && current > 50) return "50U";
    if (previous >= 50 && current < 50) return "50D";
    if (previous <= 70 && current > 70) return "70U";
    if (previous >= 70 && current < 70) return "70D";
    return null;
  }

  function calculateRsiTrend(events) {
    const history = events.slice(0, 10);
    for (let index = history.length - 1; index > 0; index -= 1) {
      const current = history[index];
      const previous = history[index - 1];
      if (previous === "30U" && current === "50U") return "uptrand1";
      if (previous === "50U" && current === "70U") return "uptrand2";
      if (previous === "70D" && current === "50D") return "downtrand1";
      if (previous === "50D" && current === "30D") return "downtrand2";
    }
    return "None";
  }

  function calculateIndicators(candles, parameters, scope) {
    const closes = candles.map((candle) => candle[4]);
    const fast = exponentialMovingAverage(closes, parameters.macdFast);
    const slow = exponentialMovingAverage(closes, parameters.macdSlow);
    const macdLine = fast.map((value, index) => value - slow[index]);
    const macdSignal = exponentialMovingAverage(macdLine, parameters.macdSignal);
    const macdHistogram = macdLine.map((value, index) => value - macdSignal[index]);
    const rsi = calculateRsi(closes, parameters.rsiPeriod);
    const rows = Array.from({ length: candles.length }, () => ({}));

    let activePeak = null;
    let activeTrough = null;
    let macdPeak = null;
    let macdTrough = null;
    let previousMacdPeak = null;
    let previousMacdTrough = null;
    let upLimit = null;
    let downLimit = null;
    let upCrossLine = null;
    let downCrossLine = null;
    const initialCrosses = { mlup: null, mldp: null, msup: null, msdp: null };
    const rsiStateEvents = { "30U": [], "30D": [], "70U": [], "70D": [] };
    const rsiTrendEvents = [];
    let latestRsiStatus = "None";

    for (let index = 0; index < candles.length; index += 1) {
      const candle = candles[index];
      const row = rows[index];
      const closedIndex = index - 1;
      const crossIndex = index - 2;
      const rsiCount = index - parameters.rsiPeriod + 2;

      if (closedIndex >= 0) {
        const value = macdLine[closedIndex];
        const previous = closedIndex ? macdLine[closedIndex - 1] : 0;
        const point = { value, price: candles[closedIndex][1] };
        if (previous >= 0 && value < 0) {
          if (activePeak) {
            previousMacdPeak = macdPeak;
            macdPeak = activePeak;
          }
          activePeak = null;
          activeTrough = point;
        } else if (previous <= 0 && value > 0) {
          if (activeTrough) {
            previousMacdTrough = macdTrough;
            macdTrough = activeTrough;
          }
          activeTrough = null;
          activePeak = point;
        } else if (value > 0) {
          if (!activePeak || value > activePeak.value) activePeak = point;
        } else if (value < 0) {
          if (!activeTrough || value < activeTrough.value) activeTrough = point;
        }

        const relativeRsiIndex = closedIndex - (parameters.rsiPeriod - 1);
        const event = rsiCross(rsi[closedIndex - 1] ?? null, rsi[closedIndex]);
        if (relativeRsiIndex >= 2 && event) {
          if (["30U", "30D", "70U", "70D"].includes(event)) {
            latestRsiStatus = event;
          }
          if (rsiTrendEvents[rsiTrendEvents.length - 1] !== event) {
            rsiTrendEvents.push(event);
          }
        }
        if (relativeRsiIndex > 2 && event && rsiStateEvents[event]) {
          const opens = candles.slice(closedIndex - 3, closedIndex + 1)
            .map((item) => item[1]);
          if (opens.length === 4) {
            const price = event.endsWith("U") ? Math.min(...opens) : Math.max(...opens);
            rsiStateEvents[event].unshift(price);
            rsiStateEvents[event] = rsiStateEvents[event].slice(0, 2);
          }
        }
      }

      if (crossIndex > 2) {
        for (let crossScan = crossIndex; crossScan > 2; crossScan -= 1) {
          const currentLine = macdLine[crossScan];
          const previousLine = macdLine[crossScan - 1];
          const currentSignal = macdSignal[crossScan];
          const previousSignal = macdSignal[crossScan - 1];
          if (upLimit === null && currentLine > currentSignal &&
            previousLine < previousSignal) {
            upLimit = Math.min(...macdLine.slice(crossScan - 3, crossScan + 1));
            upCrossLine = currentLine;
          }
          if (downLimit === null && currentLine < currentSignal &&
            previousLine > previousSignal) {
            downLimit = Math.max(...macdLine.slice(crossScan - 3, crossScan + 1));
            downCrossLine = currentLine;
          }
          if (upLimit !== null && downLimit !== null) break;
        }
      }

      if (crossIndex > 0) {
        for (let crossScan = crossIndex; crossScan > 0; crossScan -= 1) {
          const previousLine = macdLine[crossScan - 1];
          const currentLine = macdLine[crossScan];
          const previousSignal = macdSignal[crossScan - 1];
          const currentSignal = macdSignal[crossScan];
          const price = candles[crossScan][1];
          if (initialCrosses.mlup === null && previousLine < 0 && currentLine > 0) {
            initialCrosses.mlup = price;
          }
          if (initialCrosses.mldp === null && previousLine > 0 && currentLine < 0) {
            initialCrosses.mldp = price;
          }
          if (initialCrosses.msup === null && previousSignal < 0 && currentSignal > 0) {
            initialCrosses.msup = price;
          }
          if (initialCrosses.msdp === null && previousSignal > 0 && currentSignal < 0) {
            initialCrosses.msdp = price;
          }
          if (Object.values(initialCrosses).every((value) => value !== null)) break;
        }
      }

      row.symbol = scope.symbol;
      row.market = scope.market;
      row.interval = scope.interval;
      row["symbol"] = scope.symbol;
      row.timestamp = candle[0];
      row.klineCount = index + 1;

      for (let offset = 0; offset < 5; offset += 1) {
        const sourceIndex = index - offset;
        if (sourceIndex < 0) continue;
        set(row, `ml${offset}r`, macdLine[sourceIndex], 8);
        set(row, `ms${offset}r`, macdSignal[sourceIndex], 8);
        set(row, `mh${offset}r`, macdHistogram[sourceIndex], 8);
        if (rsiCount >= 5 && rsi[sourceIndex] !== null) {
          set(row, `r${offset}r`, rsi[sourceIndex], 2);
        }
        const sourceCandle = candles[sourceIndex];
        for (const [suffix, candleSlot] of [
          ["o", 1], ["h", 2], ["l", 3], ["c", 4], ["volume", 5],
        ]) {
          set(row, `${suffix}${offset}${suffix === "volume" ? "" : "r"}`,
            sourceCandle[candleSlot]);
        }
      }

      const previousClosed = index >= 2 ? index - 1 : -1;
      const twoClosed = index >= 2 ? index - 2 : -1;
      if (previousClosed >= 0 && twoClosed >= 0) {
        row["mlu"] = macdLine[previousClosed] > macdLine[twoClosed];
        row["mld"] = macdLine[previousClosed] < macdLine[twoClosed];
        row["ml0u"] = macdLine[previousClosed] > 0;
        row["ml0d"] = macdLine[previousClosed] < 0;
        row["mlsu"] = macdLine[previousClosed] > macdSignal[previousClosed];
        row["mlsd"] = macdLine[previousClosed] < macdSignal[previousClosed];
      }
      if (index >= 1) {
        row["mlsuc"] = macdLine[index - 1] <= macdSignal[index - 1]
          && macdLine[index] > macdSignal[index];
        row["mlsdc"] = macdLine[index - 1] >= macdSignal[index - 1]
          && macdLine[index] < macdSignal[index];
      }

      const latestClosedMacd = closedIndex >= 0 ? macdLine[closedIndex] : null;
      const latestPeak = latestClosedMacd > 0 ? activePeak : null;
      const latestTrough = latestClosedMacd < 0 ? activeTrough : null;
      set(row, "mpk", macdPeak?.value ?? 0, 8);
      set(row, "mpkp", macdPeak?.price ?? 0, 2);
      set(row, "pmpk", previousMacdPeak?.value ?? null, 8);
      set(row, "pmpkp", previousMacdPeak?.price ?? null, 2);
      set(row, "mtr", macdTrough?.value ?? 0, 8);
      set(row, "mtrp", macdTrough?.price ?? 0, 2);
      set(row, "pmtr", previousMacdTrough?.value ?? null, 8);
      set(row, "pmtrp", previousMacdTrough?.price ?? null, 2);
      set(row, "mlpk", latestPeak?.value ?? null, 8);
      set(row, "mlpkp", latestPeak?.price ?? null, 2);
      set(row, "mltr", latestTrough?.value ?? null, 8);
      set(row, "mltrp", latestTrough?.price ?? null, 2);
      set(row, "mav", ((macdPeak?.value ?? 0) + (macdTrough?.value ?? 0)) / 2, 8);

      set(row, "mul", upLimit, 8);
      set(row, "mdl", downLimit, 8);
      set(row, "mulcl", upCrossLine, 8);
      set(row, "mdlcl", downCrossLine, 8);
      for (const [key, value] of Object.entries(initialCrosses)) {
        set(row, key, value, 2);
      }

      if (rsiCount >= 5) {
        for (let offset = 0; offset < 5; offset += 1) {
          set(row, `r${offset}r`, rsi[index - offset], 2);
        }
        const r0 = row["r0r"];
        const r1 = row["r1r"];
        const r2 = row["r2r"];
        row["c3u"] = r2 <= 30 && r1 > 30 ? "UP" : "--";
        row["c7u"] = r2 <= 70 && r1 > 70 ? "UP" : "--";
        row["c3d"] = r2 >= 30 && r1 < 30 ? "DOWN" : "--";
        row["c7d"] = r2 >= 70 && r1 < 70 ? "DOWN" : "--";
        row["r0r"] = r0;
      }

      row["rls"] = rsiCount >= 4 ? latestRsiStatus : "None";
      row["rtr"] = rsiCount >= 4 ? calculateRsiTrend(rsiTrendEvents) : "None";
      for (const [event, keys] of Object.entries({
        "30U": ["s30u0", "s30u1"],
        "30D": ["s30d0", "s30d1"],
        "70U": ["s70u0", "s70u1"],
        "70D": ["s70d0", "s70d1"],
      })) {
        const prices = rsiStateEvents[event];
        set(row, `${keys[0]}`, prices[0] ?? null);
        set(row, `${keys[1]}`, prices[1] ?? null);
      }
      const s30u = rsiStateEvents["30U"][0];
      const s70d = rsiStateEvents["70D"][0];
      set(row, "ravs", s30u && s70d ? (s30u + s70d) / 2 : null, 2);

      const lastFour = candles.slice(Math.max(0, index - 3), index + 1);
      if (lastFour.length === 4) {
        const opens = lastFour.map((item) => item[1]);
        const highs = lastFour.map((item) => item[2]);
        const lows = lastFour.map((item) => item[3]);
        const closesInWindow = lastFour.map((item) => item[4]);
        set(row, "mino", Math.min(...opens));
        set(row, "maxo", Math.max(...opens));
        set(row, "minc", Math.min(...closesInWindow));
        set(row, "maxc", Math.max(...closesInWindow));
        set(row, "maxh", Math.max(...highs));
        set(row, "minl", Math.min(...lows));
        row["o_u"] = opens[3] > opens[2];
        row["o_d"] = opens[3] < opens[2];
      }
    }

    return rows;
  }

  function compare(left, operator, right) {
    if (left === null || left === undefined ||
      right === null || right === undefined) return false;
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

  function matchesRule(rule, row) {
    if (!rule.enabled || rule.conditions.length === 0) return false;
    const results = rule.conditions.map((condition) => {
      const right = condition.valueMode === "field"
        ? row[condition.rightField] : condition.value;
      return compare(row[condition.field], condition.operator, right);
    });
    let anyGroupMatches = false;
    let currentAndGroup = results[0];
    for (let index = 1; index < results.length; index += 1) {
      if (rule.conditions[index].connector === "AND") {
        currentAndGroup = currentAndGroup && results[index];
      } else {
        anyGroupMatches = anyGroupMatches || currentAndGroup;
        currentAndGroup = results[index];
      }
    }
    return anyGroupMatches || currentAndGroup;
  }

  function flattenIndicatorSnapshot(snapshot, candle, scope) {
    if (!snapshot || typeof snapshot !== "object") return null;
    const row = {
      symbol: scope.symbol,
      market: scope.market,
      interval: scope.interval,
      timestamp: candle?.[0] ?? null,
      klineCount: snapshot.klineCount ?? null,
    };
    for (const [key, value] of Object.entries(snapshot)) {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        for (const [nestedKey, nestedValue] of Object.entries(value)) {
          row[nestedKey] = nestedValue;
        }
      } else {
        row[key] = value;
      }
    }
    if (Array.isArray(candle) && candle.length >= 6) {
      row.o0r = candle[1];
      row.h0r = candle[2];
      row.l0r = candle[3];
      row.c0r = candle[4];
      row.volume0 = candle[5];
    }
    return row;
  }

  function evaluateSnapshotRules(inputConfig, snapshot, candle, scopeInput) {
    const config = validateConfig(inputConfig);
    const scope = {
      market: String(scopeInput?.market || "").toLowerCase(),
      symbol: String(scopeInput?.symbol || "").toUpperCase(),
      interval: String(scopeInput?.interval || ""),
    };
    const row = flattenIndicatorSnapshot(snapshot, candle, scope);
    if (!row) return null;
    return {
      row,
      LONG: {
        open: matchesRule(config.rules.LONG.open, row),
        close: matchesRule(config.rules.LONG.close, row),
      },
      SHORT: {
        open: matchesRule(config.rules.SHORT.open, row),
        close: matchesRule(config.rules.SHORT.close, row),
      },
    };
  }

  function makeSignal(direction, candle, scope, rule) {
    return {
      id: `RULE-${scope.market}-${scope.symbol}-${scope.interval}-${direction}-${candle[0]}`,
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
      entryReason: `${direction} · ${rule.conditions.length} нөхцөл`,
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

    const rows = calculateIndicators(candles, config.indicators, scope);
    const signals = [];
    const previousOpenMatch = { LONG: false, SHORT: false };
    for (let index = 0; index < candles.length; index += 1) {
      const row = rows[index];
      for (const direction of ["LONG", "SHORT"]) {
        const closeRule = config.rules[direction].close;
        if (!closeRule.enabled || !matchesRule(closeRule, row)) continue;
        for (const signal of signals) {
          if (signal.status !== "OPEN" || signal.direction !== direction) continue;
          signal.status = "CLOSED";
          signal.closedAt = candles[index][0];
          signal.closePrice = candles[index][4];
          signal.pnl = direction === "LONG"
            ? signal.closePrice - signal.entryPrice
            : signal.entryPrice - signal.closePrice;
          signal.pnlType = "realized";
          signal.exitReason = `${direction} хаах нөхцөл биелсэн`;
        }
      }

      for (const direction of ["LONG", "SHORT"]) {
        const openRule = config.rules[direction].open;
        const matches = matchesRule(openRule, row);
        const triggered = matches && !previousOpenMatch[direction];
        previousOpenMatch[direction] = matches;
        if (!triggered || signals.some((signal) =>
          signal.status === "OPEN" && signal.direction === direction
        )) continue;
        signals.push(makeSignal(direction, candles[index], scope, openRule));
      }
    }

    return keepLatestSignals(signals);
  }

  global.MglSignalConditions = {
    storageKey: STORAGE_KEY,
    fields: FIELDS,
    operators: OPERATORS,
    getDefaultConfig,
    validateConfig,
    calculateIndicators,
    operatorsForField,
    loadConfig,
    saveConfig,
    buildSignals,
    flattenIndicatorSnapshot,
    evaluateSnapshotRules,
  };
})(typeof window === "undefined" ? globalThis : window);
