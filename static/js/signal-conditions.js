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
  const PERMISSION_NAMES = {
    LONG: ["long_permission1", "long_permission2", "long_permission3"],
    SHORT: ["short_permission1", "short_permission2", "short_permission3"],
  };
  const ALL_PERMISSION_NAMES = [...PERMISSION_NAMES.LONG, ...PERMISSION_NAMES.SHORT];

  function addField(value, label, type, category, enumValues) {
    const displayName = value.includes(".")
      ? value.slice(value.lastIndexOf(".") + 1)
      : value;
    const field = { value, label, type, category, displayName, enumValues };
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
    ["mpkpmax", "Сүүлд баталгаажсан оргилын үеийн хамгийн өндөр үнэ"],
    ["pmpk", "Өмнөх MACD оргил"],
    ["pmpkp", "Өмнөх оргилын үнэ"],
    ["pmpkpmax", "Өмнөх оргилын үеийн хамгийн өндөр үнэ"],
    ["mtr", "Сүүлд баталгаажсан MACD ёроол"],
    ["mtrp", "Сүүлд баталгаажсан ёроолын үнэ"],
    ["mtrpmin", "Сүүлд баталгаажсан ёроолын үеийн хамгийн бага үнэ"],
    ["pmtr", "Өмнөх MACD ёроол"],
    ["pmtrp", "Өмнөх ёроолын үнэ"],
    ["pmtrpmin", "Өмнөх ёроолын үеийн хамгийн бага үнэ"],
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

  for (const [field, label, enumValues] of [
    ["c3u", "RSI 30-ыг дээш огтолсон эсэх", ["UP", "DOWN", "--"]],
    ["c7u", "RSI 70-ыг дээш огтолсон эсэх", ["UP", "DOWN", "--"]],
    ["c3d", "RSI 30-ыг доош огтолсон эсэх", ["UP", "DOWN", "--"]],
    ["c7d", "RSI 70-ыг доош огтолсон эсэх", ["UP", "DOWN", "--"]],
    ["rls", "RSI сүүлийн төлөв", ["30U", "30D", "70U", "70D", "None"]],
    ["rtr", "RSI тренд", ["uptrand1", "uptrand2", "downtrand1", "downtrand2", "None"]],
  ]) addField(field, label, "string", "RSI төлөв", enumValues);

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

  for (const [direction, names] of Object.entries(PERMISSION_NAMES)) {
    names.forEach((name, index) => {
      addField(name, `${direction} Permission ${index + 1}`, "boolean", "Permission");
    });
  }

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
    version: 4,
    positionMode: "single",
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
    permissions: {
      LONG: {
        reset: { enabled: false, conditions: [] },
        groups: [
          { name: "long_permission1", enabled: false, conditions: [] },
          { name: "long_permission2", enabled: false, conditions: [] },
          { name: "long_permission3", enabled: false, conditions: [] },
        ],
      },
      SHORT: {
        reset: { enabled: false, conditions: [] },
        groups: [
          { name: "short_permission1", enabled: false, conditions: [] },
          { name: "short_permission2", enabled: false, conditions: [] },
          { name: "short_permission3", enabled: false, conditions: [] },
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
    if (input.version === 2 || input.version === 3 || input.version === 4) {
      const normalized = JSON.parse(JSON.stringify(input));
      const normalizeField = (field, direction) => {
        if (typeof field !== "string") return field;
        const legacyPermission = /^permission([1-3])$/.exec(field);
        if (legacyPermission) {
          return `${direction.toLowerCase()}_${field}`;
        }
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
            condition.field = normalizeField(condition.field, direction);
            if (condition.valueMode === "field") {
              condition.rightField = normalizeField(condition.rightField, direction);
            }
          });
        }
      }
      if (!normalized.permissions) {
        normalized.permissions = JSON.parse(JSON.stringify(getDefaultConfig().permissions));
      } else {
        for (const direction of ["LONG", "SHORT"]) {
          const permission = normalized.permissions[direction];
          if (!permission) {
            normalized.permissions[direction] = JSON.parse(JSON.stringify(
              getDefaultConfig().permissions[direction]
            ));
          } else {
            if (!permission.reset) {
              permission.reset = { enabled: false, conditions: [] };
            }
            if (Array.isArray(permission.reset.conditions)) {
              permission.reset.conditions.forEach((condition) => {
                condition.field = normalizeField(condition.field, direction);
                if (condition.valueMode === "field") {
                  condition.rightField = normalizeField(condition.rightField, direction);
                }
              });
            }
            if (!Array.isArray(permission.groups)) {
              permission.groups = JSON.parse(JSON.stringify(
                getDefaultConfig().permissions[direction].groups
              ));
            } else {
              permission.groups.forEach((group, index) => {
                const expectedName = PERMISSION_NAMES[direction][index];
                if (/^permission[1-3]$/.test(group.name)) {
                  group.name = `${direction.toLowerCase()}_${group.name}`;
                } else if (expectedName && !PERMISSION_NAMES[direction].includes(group.name)) {
                  group.name = expectedName;
                }
                if (!Array.isArray(group.conditions)) return;
                group.conditions.forEach((condition) => {
                  condition.field = normalizeField(condition.field, direction);
                  if (condition.valueMode === "field") {
                    condition.rightField = normalizeField(condition.rightField, direction);
                  }
                });
              });
            }
          }
        }
      }
      normalized.version = 4;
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
    return {
      version: 4,
      positionMode: input.positionMode === "many" ? "many" : "single",
      indicators: input.indicators,
      rules,
      permissions: JSON.parse(JSON.stringify(getDefaultConfig().permissions)),
    };
  }

  function operatorsForField(field) {
    const definition = FIELD_MAP[field];
    return definition?.type === "number"
      ? OPERATORS
      : OPERATORS.filter((operator) => operator.value === "==" || operator.value === "!=");
  }

  function validatePermissionRule(rule, direction, name) {
    if (!rule || typeof rule.enabled !== "boolean" ||
      !Array.isArray(rule.conditions)) {
      throw new Error(`${direction} ${name} тохиргоо буруу байна.`);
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
        (index === 0 && condition.connector !== null && condition.connector !== undefined) ||
        (index > 0 && !["AND", "OR"].includes(condition.connector))) {
        throw new Error(`${direction} ${name} дэх дэмжигдэхгүй нөхцөл байна.`);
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
        value = Number(condition.value);
        if (!Number.isFinite(value)) {
          throw new Error(`${direction} ${name} утга тоо байх ёстой.`);
        }
      } else if (definition.type === "boolean") {
        if (typeof condition.value !== "boolean") {
          throw new Error(`${direction} ${name} утга true эсвэл false байх ёстой.`);
        }
        value = condition.value;
      } else {
        if (typeof condition.value !== "string" || !condition.value.trim()) {
          throw new Error(`${direction} ${name} утга текст байх ёстой.`);
        }
        value = condition.value.trim();
        if (definition.enumValues?.length && !definition.enumValues.includes(value)) {
          throw new Error(`${direction} ${name} утга сонгосон жагсаалтад байх ёстой.`);
        }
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
      throw new Error(`${direction} ${name} идэвхтэй бол дор хаяж нэг нөхцөл шаардлагатай.`);
    }
    return { enabled: rule.enabled, conditions };
  }

  function validateConfig(rawInput) {
    const input = migrateConfig(rawInput);
    const indicators = input.indicators || {};
    const positionMode = input.positionMode === "many" ? "many" : "single";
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
            if (definition.enumValues?.length &&
              !definition.enumValues.includes(value)) {
              throw new Error(`${direction} ${action} утга сонгосон жагсаалтад байх ёстой.`);
            }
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

    const permissions = {};
    for (const direction of ["LONG", "SHORT"]) {
      const permissionInput = input.permissions?.[direction]
        || getDefaultConfig().permissions[direction];
      permissions[direction] = {
        reset: validatePermissionRule(permissionInput.reset, direction, "reset"),
        groups: PERMISSION_NAMES[direction].map((name) => {
          const group = permissionInput.groups?.find((item) => item.name === name)
            || { name, enabled: false, conditions: [] };
          return {
            name,
            ...validatePermissionRule(
              { enabled: group.enabled, conditions: group.conditions },
              direction,
              name,
            ),
          };
        }),
      };
    }

    return {
      version: 4,
      positionMode,
      indicators: { macdFast, macdSlow, macdSignal, rsiPeriod },
      rules,
      permissions,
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

  function createPermissionState(config, previousState) {
    const state = {};
    for (const direction of ["LONG", "SHORT"]) {
      state[direction] = {};
      for (const name of PERMISSION_NAMES[direction]) {
        state[direction][name] = Boolean(previousState?.[direction]?.[name]);
      }
    }
    return state;
  }

  function evaluatePermissionState(config, row, previousState) {
    const state = createPermissionState(config, previousState);
    const diagnostics = {};
    for (const direction of ["LONG", "SHORT"]) {
      const permissions = config.permissions?.[direction];
      if (!permissions) {
        diagnostics[direction] = {
          reset: { enabled: false, matched: false },
          groups: [],
        };
        continue;
      }
      const currentRow = () => ({
        ...row,
        ...state.LONG,
        ...state.SHORT,
      });
      diagnostics[direction] = { reset: null, groups: [] };
      for (const group of permissions.groups || []) {
        const matched = matchesRule(group, currentRow());
        diagnostics[direction].groups.push({
          name: group.name,
          enabled: group.enabled,
          matched,
        });
        if (matched) state[direction][group.name] = true;
      }
      const resetMatched = matchesRule(permissions.reset, currentRow());
      diagnostics[direction].reset = {
        enabled: permissions.reset.enabled,
        matched: resetMatched,
      };
      if (resetMatched) {
        for (const name of PERMISSION_NAMES[direction]) {
          state[direction][name] = false;
        }
      }
    }
    return { state, diagnostics };
  }

  function updatePermissionState(config, row, previousState) {
    return evaluatePermissionState(config, row, previousState).state;
  }

  function flattenIndicatorSnapshot(snapshot, candle, scope, permissionState) {
    if (!snapshot || typeof snapshot !== "object") return null;
    function normalizeSnapshotValue(key, value) {
      const definition = FIELD_MAP[key];
      if (definition?.type === "boolean") {
        if (value === true || value === false) return value;
        if (typeof value === "string") {
          const normalized = value.trim().toLowerCase();
          if (normalized === "true") return true;
          if (normalized === "false") return false;
        }
        if (value === 1 || value === 0) return value === 1;
        return value;
      }
      if (definition?.type !== "number" || value === null || value === "") return value;
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    }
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
          row[nestedKey] = normalizeSnapshotValue(nestedKey, nestedValue);
        }
      } else {
        row[key] = normalizeSnapshotValue(key, value);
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

  function evaluateSnapshotRules(inputConfig, snapshot, candle, scopeInput, permissionState) {
    const config = validateConfig(inputConfig);
    const scope = {
      market: String(scopeInput?.market || "").toLowerCase(),
      symbol: String(scopeInput?.symbol || "").toUpperCase(),
      interval: String(scopeInput?.interval || ""),
    };
    const row = flattenIndicatorSnapshot(snapshot, candle, scope);
    if (!row) return null;
    const nextPermissionState = updatePermissionState(config, row, permissionState);
    const evaluatedRow = {
      ...row,
      ...nextPermissionState.LONG,
      ...nextPermissionState.SHORT,
    };
    return {
      row,
      permissionState: nextPermissionState,
      LONG: {
        open: matchesRule(config.rules.LONG.open, evaluatedRow),
        close: matchesRule(config.rules.LONG.close, evaluatedRow),
      },
      SHORT: {
        open: matchesRule(config.rules.SHORT.open, evaluatedRow),
        close: matchesRule(config.rules.SHORT.close, evaluatedRow),
      },
    };
  }

  function formatDiagnosticValue(value) {
    if (value === null || value === undefined) return "ӨГӨГДӨЛ БАЙХГҮЙ";
    if (typeof value === "boolean") return value ? "true" : "false";
    if (typeof value === "string") return value.trim() ? value : '""';
    if (typeof value === "number") return Number.isFinite(value)
      ? String(value) : "ӨГӨГДӨЛ БАЙХГҮЙ";
    return JSON.stringify(value);
  }

  function describeSnapshotRules(inputConfig, snapshot, candle, scopeInput, permissionState) {
    const config = validateConfig(inputConfig);
    const scope = {
      market: String(scopeInput?.market || "").toLowerCase(),
      symbol: String(scopeInput?.symbol || "").toUpperCase(),
      interval: String(scopeInput?.interval || ""),
    };
    const row = flattenIndicatorSnapshot(snapshot, candle, scope);
    if (!row) return null;
    const permissionResult = evaluatePermissionState(config, row, permissionState);
    const nextPermissionState = permissionResult.state;

    const ruleDescription = (rule, directionRow) => {
      if (!rule.enabled) {
        return { enabled: false, matched: false, conditions: [] };
      }
      if (rule.conditions.length === 0) {
        return { enabled: true, matched: false, conditions: [] };
      }
      const conditions = rule.conditions.map((condition, index) => {
        const left = directionRow[condition.field];
        const right = condition.valueMode === "field"
          ? directionRow[condition.rightField] : condition.value;
        return {
          connector: index === 0 ? null : condition.connector,
          field: condition.field,
          operator: condition.operator,
          rightField: condition.valueMode === "field" ? condition.rightField : null,
          left: formatDiagnosticValue(left),
          right: formatDiagnosticValue(right),
          leftValue: left,
          rightValue: right,
          matched: compare(left, condition.operator, right),
        };
      });
      return {
        enabled: true,
        matched: matchesRule(rule, directionRow),
        conditions,
      };
    };

    const evaluatedRow = {
      ...row,
      ...nextPermissionState.LONG,
      ...nextPermissionState.SHORT,
    };

    return {
      row,
      permissionState: nextPermissionState,
      permissions: Object.fromEntries(["LONG", "SHORT"].map((direction) => [
        direction,
        {
          state: nextPermissionState[direction],
          reset: permissionResult.diagnostics[direction].reset,
          groups: permissionResult.diagnostics[direction].groups,
        },
      ])),
      timestamp: candle?.[0] ?? null,
      positionMode: config.positionMode,
      LONG: {
        open: ruleDescription(config.rules.LONG.open, evaluatedRow),
        close: ruleDescription(config.rules.LONG.close, evaluatedRow),
      },
      SHORT: {
        open: ruleDescription(config.rules.SHORT.open, evaluatedRow),
        close: ruleDescription(config.rules.SHORT.close, evaluatedRow),
      },
    };
  }

  global.MglSignalConditions = {
    storageKey: STORAGE_KEY,
    fields: FIELDS,
    operators: OPERATORS,
    getDefaultConfig,
    validateConfig,
    operatorsForField,
    loadConfig,
    saveConfig,
    flattenIndicatorSnapshot,
    evaluateSnapshotRules,
    describeSnapshotRules,
    createPermissionState,
    updatePermissionState,
  };
})(typeof window === "undefined" ? globalThis : window);
