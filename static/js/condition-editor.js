(function () {
  "use strict";

  const engine = window.MglSignalConditions;
  const status = document.getElementById("saveStatus");
  if (!engine) {
    status.textContent = "Нөхцөлийн engine ачаалсангүй.";
    status.dataset.state = "error";
    return;
  }

  function setStatus(message, state) {
    status.textContent = message;
    status.dataset.state = state;
  }

  function formatSavedConfig(config, savedAt = new Date()) {
    const savedDate = savedAt instanceof Date ? savedAt : new Date(savedAt);
    const dateText = Number.isNaN(savedDate.getTime())
      ? String(savedAt)
      : savedDate.toLocaleString("mn-MN", {
          year: "numeric", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", second: "2-digit",
          hour12: false,
        });
    const lines = [
      `Хадгалагдсан огноо: ${dateText}`,
      `Position mode=${config.positionMode === "many" ? "Many positions" : "Single position"}`,
      `MACD Fast=${config.indicators.macdFast}; MACD Slow=${config.indicators.macdSlow}; MACD Signal=${config.indicators.macdSignal}; RSI Period=${config.indicators.rsiPeriod}`,
    ];
    for (const direction of ["LONG", "SHORT"]) {
      for (const action of ["open", "close"]) {
        const rule = config.rules[direction][action];
        const title = `${direction} ${action === "open" ? "Нээх" : "Хаах"}`;
        if (!rule.enabled) {
          lines.push(`${title}: ИДЭВХГҮЙ`);
          continue;
        }
        const conditions = rule.conditions.map((condition, index) => {
          const connector = index === 0 ? "" : `${condition.connector} `;
          const right = condition.valueMode === "field"
            ? condition.rightField : String(condition.value);
          return `${connector}${condition.field} ${condition.operator} ${right}`;
        });
        lines.push(`${title}: ${conditions.join(" ") || "Нөхцөл алга"}`);
      }
      const permissions = config.permissions?.[direction];
      if (permissions) {
        if (permissions.reset.enabled) {
          const resetConditions = permissions.reset.conditions.map((condition, index) => {
            const connector = index === 0 ? "" : `${condition.connector} `;
            const right = condition.valueMode === "field"
              ? condition.rightField : String(condition.value);
            return `${connector}${condition.field} ${condition.operator} ${right}`;
          });
          lines.push(`${direction} permission reset: ${resetConditions.join(" ") || "Нөхцөл алга"}`);
        } else {
          lines.push(`${direction} permission reset: ИДЭВХГҮЙ`);
        }
        for (const group of permissions.groups || []) {
          if (!group.enabled) {
            lines.push(`${direction} ${group.name}: ИДЭВХГҮЙ`);
            continue;
          }
          const conditions = group.conditions.map((condition, index) => {
            const connector = index === 0 ? "" : `${condition.connector} `;
            const right = condition.valueMode === "field"
              ? condition.rightField : String(condition.value);
            return `${connector}${condition.field} ${condition.operator} ${right}`;
          });
          lines.push(`${direction} ${group.name}: ${conditions.join(" ") || "Нөхцөл алга"}`);
        }
      }
    }
    return lines.join("\n");
  }

  function formatLiveDiagnostic(description) {
    if (!description) return "Live indicator snapshot ирсэнгүй.";
    const lines = [
      `Live snapshot | ${description.timestamp ? new Date(description.timestamp).toLocaleString("mn-MN") : "timestamp байхгүй"}`,
      `Position mode=${description.positionMode === "many" ? "Many positions" : "Single position"}`,
    ];
    for (const direction of ["LONG", "SHORT"]) {
      const permissions = description.permissions?.[direction];
      if (permissions) {
        const values = Object.entries(permissions.state)
          .map(([name, value]) => `${name}=${value}`)
          .join("; ");
        lines.push(`${direction} permissions: ${values}`);
        lines.push(`${direction} permission reset: ${permissions.reset.matched ? "ТААРСАН" : permissions.reset.enabled ? "ТААРААГҮЙ" : "ИДЭВХГҮЙ"}`);
        for (const group of permissions.groups) {
          lines.push(`${direction} ${group.name}: ${group.matched ? "ТААРСАН" : group.enabled ? "ТААРААГҮЙ" : "ИДЭВХГҮЙ"}`);
        }
      }
      for (const action of ["open", "close"]) {
        const rule = description[direction][action];
        const title = `${direction} ${action === "open" ? "Нээх" : "Хаах"}`;
        if (!rule.enabled) {
          lines.push(`${title}: ИДЭВХГҮЙ`);
          continue;
        }
        if (!rule.conditions.length) {
          lines.push(`${title}: НӨХЦӨЛ АЛГА`);
          continue;
        }
        lines.push(`${title}: ${rule.matched ? "НИЙЛБЭР ТААРСАН" : "НИЙЛБЭР ТААРААГҮЙ"}`);
        for (const condition of rule.conditions) {
          const prefix = condition.connector ? `${condition.connector} ` : "";
          const right = condition.rightField
            ? `${condition.rightField}=${condition.right}`
            : String(condition.right);
          lines.push(`  ${prefix}${condition.field}=${condition.left} ${condition.operator} ${right} -> ${condition.matched ? "ТААРСАН" : "ТААРААГҮЙ"}`);
        }
      }
    }
    return lines.join("\n");
  }

  function makeSelect(options, value, label) {
    const select = document.createElement("select");
    select.setAttribute("aria-label", label);
    for (const item of options) {
      const option = document.createElement("option");
      option.value = item.value;
      option.textContent = item.label;
      select.append(option);
    }
    select.value = String(value);
    return select;
  }

  function makeFieldSelect(value, type) {
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Өгөгдлийн талбар");
    const categories = new Map();
    for (const field of engine.fields.filter((item) => !type || item.type === type)) {
      if (!categories.has(field.category)) {
        const group = document.createElement("optgroup");
        group.label = field.category;
        categories.set(field.category, group);
        select.append(group);
      }
      const option = document.createElement("option");
      option.value = field.value;
      option.textContent = field.displayName || field.value;
      option.title = field.label;
      categories.get(field.category).append(option);
    }
    select.value = value;
    return select;
  }

  function makeValueControl(field, value) {
    if (field.type === "boolean") {
      const select = makeSelect([
        { value: "true", label: "true" },
        { value: "false", label: "false" },
      ], value, "Харьцуулах утга");
      select.dataset.conditionValue = "";
      return select;
    }
    if (field.type === "string" && field.enumValues?.length) {
      const select = makeSelect(
        field.enumValues.map((item) => ({ value: item, label: item })),
        value,
        "Харьцуулах утга",
      );
      select.dataset.conditionValue = "";
      return select;
    }
    const input = document.createElement("input");
    input.type = field.type === "number" ? "number" : "text";
    if (field.type === "number") input.step = "any";
    input.value = value === null || value === undefined ? "" : String(value);
    input.setAttribute("aria-label", "Харьцуулах утга");
    input.dataset.conditionValue = "";
    return input;
  }

  function defaultRightField(field) {
    const compatible = engine.fields.filter((item) => item.type === field.type);
    return compatible.find((item) =>
      item.category === field.category && item.value !== field.value
    )?.value || compatible.find((item) => item.value !== field.value)?.value
      || compatible[0].value;
  }

  function renderOperand(container, mode, field, condition) {
    container.replaceChildren();
    if (mode === "field") {
      const rightField = engine.fields.some((item) =>
        item.value === condition.rightField && item.type === field.type
      ) ? condition.rightField : defaultRightField(field);
      const select = makeFieldSelect(rightField, field.type);
      select.dataset.conditionRightField = "";
      container.append(select);
      return;
    }

    const defaultValue = condition.value ?? (
      field.type === "number" ? 0 : field.type === "boolean" ? false : ""
    );
    container.append(makeValueControl(field, defaultValue));
  }

  function makeConditionRow(condition, index) {
    const row = document.createElement("div");
    row.className = "condition-row";

    const connector = document.createElement("select");
    connector.setAttribute("aria-label", "Өмнөх нөхцөлтэй холбох");
    connector.dataset.conditionConnector = "";
    if (index === 0) {
      const firstOption = document.createElement("option");
      firstOption.value = "";
      firstOption.textContent = "Эхлэл";
      connector.append(firstOption);
      connector.disabled = true;
    } else {
      connector.append(
        Object.assign(document.createElement("option"), {
          value: "AND",
          textContent: "AND",
        }),
        Object.assign(document.createElement("option"), {
          value: "OR",
          textContent: "OR",
        }),
      );
      connector.value = condition.connector || "AND";
    }
    row.append(connector);

    const fieldSelect = makeFieldSelect(condition.field);
    fieldSelect.dataset.conditionField = "";
    const field = engine.fields.find((item) => item.value === condition.field);
    const operatorSelect = makeSelect(
      engine.operatorsForField(condition.field),
      condition.operator,
      "Харьцуулах оператор",
    );
    operatorSelect.dataset.conditionOperator = "";
    function operandValueLabel(selectedField) {
      return selectedField.type === "number"
        ? "Тоо"
        : selectedField.type === "boolean" ? "Boolean" : "Текст";
    }
    const modeSelect = makeSelect([
      { value: "value", label: operandValueLabel(field) },
      { value: "field", label: "Өөр талбар" },
    ], condition.valueMode ?? "value", "Баруун талын төрөл");
    modeSelect.dataset.conditionValueMode = "";
    const operand = document.createElement("div");
    operand.className = "condition-operand";
    operand.dataset.conditionOperand = "";
    renderOperand(operand, modeSelect.value, field, condition);

    fieldSelect.addEventListener("change", () => {
      const selectedField = engine.fields.find((field) => field.value === fieldSelect.value);
      operatorSelect.replaceChildren();
      for (const operator of engine.operatorsForField(fieldSelect.value)) {
        const option = document.createElement("option");
        option.value = operator.value;
        option.textContent = operator.label;
        operatorSelect.append(option);
      }
      operatorSelect.value = engine.operatorsForField(fieldSelect.value)[0].value;
      modeSelect.options[0].textContent = operandValueLabel(selectedField);
      modeSelect.value = "value";
      renderOperand(operand, modeSelect.value, selectedField, {});
    });
    modeSelect.addEventListener("change", () => {
      const selectedField = engine.fields.find((field) => field.value === fieldSelect.value);
      renderOperand(operand, modeSelect.value, selectedField, {});
    });
    row.append(fieldSelect, operatorSelect, modeSelect, operand);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Нөхцөл устгах";
    remove.setAttribute("aria-label", "Нөхцөл устгах");
    remove.addEventListener("click", () => {
      const list = row.parentElement;
      const ruleGroup = row.closest("[data-rule-direction]");
      const permissionGroup = row.closest("[data-permission-name]");
      const permissionContainer = row.closest("[data-permission-direction]");
      row.remove();
      Array.from(list.children)
        .forEach((item, rowIndex) => {
          const itemConnector = item.querySelector("[data-condition-connector]");
          if (rowIndex === 0) {
            itemConnector.disabled = true;
            itemConnector.replaceChildren();
            const option = document.createElement("option");
            option.value = "";
            option.textContent = "Эхлэл";
            itemConnector.append(option);
          } else if (itemConnector.disabled) {
            itemConnector.disabled = false;
            itemConnector.replaceChildren();
            for (const name of ["AND", "OR"]) {
              const option = document.createElement("option");
              option.value = name;
              option.textContent = name;
              itemConnector.append(option);
            }
            itemConnector.value = "AND";
          }
        });
      const addButton = ruleGroup
        ? ruleGroup.querySelector("[data-add-condition]")
        : permissionGroup
          ? permissionGroup.querySelector("[data-add-permission-group-condition]")
          : permissionContainer?.querySelector("[data-add-permission-reset-condition]");
      if (addButton) addButton.disabled = Boolean(ruleGroup) && list.children.length >= 8;
    });
    row.append(remove);
    return row;
  }

  function updateAddButton(group) {
    const list = group.querySelector("[data-conditions]");
    group.querySelector("[data-add-condition]").disabled = list.children.length >= 8;
  }

  function renderConfig(config) {
    document.getElementById("macdFast").value = String(config.indicators.macdFast);
    document.getElementById("macdSlow").value = String(config.indicators.macdSlow);
    document.getElementById("macdSignal").value = String(config.indicators.macdSignal);
    document.getElementById("rsiPeriod").value = String(config.indicators.rsiPeriod);
    document.getElementById("testPositionMode").value =
      config.positionMode === "many" ? "many" : "single";

    for (const group of document.querySelectorAll("[data-rule-direction]")) {
      const rule = config.rules[group.dataset.ruleDirection][group.dataset.ruleAction];
      const list = group.querySelector("[data-conditions]");
      list.replaceChildren();
      group.querySelector("[data-enabled]").checked = rule.enabled;
      rule.conditions.forEach((condition, index) => {
        list.append(makeConditionRow(condition, index));
      });
      updateAddButton(group);
    }

    for (const container of document.querySelectorAll("[data-permission-direction]")) {
      const direction = container.dataset.permissionDirection;
      const permissionConfig = config.permissions?.[direction]
        || engine.getDefaultConfig().permissions[direction];

      const resetEnabled = container.querySelector("[data-permission-reset-enabled]");
      resetEnabled.checked = permissionConfig.reset.enabled;
      const resetList = container.querySelector("[data-permission-reset-conditions]");
      resetList.replaceChildren();
      permissionConfig.reset.conditions.forEach((condition, index) => {
        resetList.append(makeConditionRow(condition, index));
      });
      container.querySelector("[data-add-permission-reset-condition]").disabled = false;

      const groupsContainer = container.querySelector("[data-permission-groups]");
      groupsContainer.replaceChildren();
      for (const groupConfig of permissionConfig.groups) {
        const block = document.createElement("div");
        block.className = "permission-block";
        block.dataset.permissionName = groupConfig.name;
        block.innerHTML = `
          <div class="permission-block-title">
            <h3>${groupConfig.name}</h3>
            <label class="enabled-control">
              <input type="checkbox" data-permission-group-enabled>
              Идэвхтэй
            </label>
          </div>
          <div class="condition-list" data-permission-group-conditions></div>
          <button type="button" data-add-permission-group-condition>+ Нөхцөл нэмэх</button>
        `;
        block.querySelector("[data-permission-group-enabled]").checked = groupConfig.enabled;
        const list = block.querySelector("[data-permission-group-conditions]");
        groupConfig.conditions.forEach((condition, index) => {
          list.append(makeConditionRow(condition, index));
        });
        const addButton = block.querySelector("[data-add-permission-group-condition]");
        addButton.disabled = false;
        addButton.addEventListener("click", () => {
          list.append(makeConditionRow({
            field: "c0r",
            operator: ">",
            valueMode: "value",
            value: 0,
            connector: list.children.length ? "AND" : null,
          }, list.children.length));
        });
        groupsContainer.append(block);
      }
    }
  }

  function readConfig() {
    const rules = { LONG: {}, SHORT: {} };
    for (const group of document.querySelectorAll("[data-rule-direction]")) {
      const conditions = Array.from(
        group.querySelector("[data-conditions]").children,
      ).map((row, index) => {
        const field = row.querySelector("[data-condition-field]").value;
        const fieldType = engine.fields.find((item) => item.value === field).type;
        const valueMode = row.querySelector("[data-condition-value-mode]").value;
        const condition = {
          field,
          operator: row.querySelector("[data-condition-operator]").value,
          valueMode,
          connector: index === 0
            ? null : row.querySelector("[data-condition-connector]").value,
        };
        if (valueMode === "field") {
          condition.rightField = row.querySelector("[data-condition-right-field]").value;
        } else {
          const rawValue = row.querySelector("[data-condition-value]").value;
          condition.value = fieldType === "boolean"
            ? rawValue === "true" : rawValue;
        }
        return condition;
      });
      rules[group.dataset.ruleDirection][group.dataset.ruleAction] = {
        enabled: group.querySelector("[data-enabled]").checked,
        conditions,
      };
    }

    const permissions = { LONG: {}, SHORT: {} };
    for (const container of document.querySelectorAll("[data-permission-direction]")) {
      const direction = container.dataset.permissionDirection;
      const readConditions = (list) => Array.from(list.children).map((row, index) => {
        const field = row.querySelector("[data-condition-field]").value;
        const fieldType = engine.fields.find((item) => item.value === field).type;
        const valueMode = row.querySelector("[data-condition-value-mode]").value;
        const condition = {
          field,
          operator: row.querySelector("[data-condition-operator]").value,
          valueMode,
          connector: index === 0 ? null : row.querySelector("[data-condition-connector]").value,
        };
        if (valueMode === "field") {
          condition.rightField = row.querySelector("[data-condition-right-field]").value;
        } else {
          const rawValue = row.querySelector("[data-condition-value]").value;
          condition.value = fieldType === "boolean"
            ? rawValue === "true" : rawValue;
        }
        return condition;
      });
      permissions[direction] = {
        reset: {
          enabled: container.querySelector("[data-permission-reset-enabled]").checked,
          conditions: readConditions(container.querySelector("[data-permission-reset-conditions]")),
        },
        groups: [],
      };
      for (const block of container.querySelectorAll("[data-permission-name]")) {
        permissions[direction].groups.push({
          name: block.dataset.permissionName,
          enabled: block.querySelector("[data-permission-group-enabled]").checked,
          conditions: readConditions(block.querySelector("[data-permission-group-conditions]")),
        });
      }

    }

    return engine.validateConfig({
      version: 4,
      positionMode: document.getElementById("testPositionMode").value,
      indicators: {
        macdFast: document.getElementById("macdFast").value,
        macdSlow: document.getElementById("macdSlow").value,
        macdSignal: document.getElementById("macdSignal").value,
        rsiPeriod: document.getElementById("rsiPeriod").value,
      },
      rules,
      permissions,
    });
  }

  for (const group of document.querySelectorAll("[data-rule-direction]")) {
    group.querySelector("[data-add-condition]").addEventListener("click", () => {
      const list = group.querySelector("[data-conditions]");
      if (list.children.length >= 8) return;
      list.append(makeConditionRow({
        field: "c0r",
        operator: ">",
        valueMode: "value",
        value: 0,
        connector: list.children.length ? "AND" : null,
      }, list.children.length));
      updateAddButton(group);
    });
  }

  for (const container of document.querySelectorAll("[data-permission-direction]")) {
    const addResetButton = container.querySelector("[data-add-permission-reset-condition]");
    const resetList = container.querySelector("[data-permission-reset-conditions]");
    addResetButton.disabled = false;
    addResetButton.addEventListener("click", () => {
      resetList.append(makeConditionRow({
        field: "c0r",
        operator: ">",
        valueMode: "value",
        value: 0,
        connector: resetList.children.length ? "AND" : null,
      }, resetList.children.length));
    });
  }

  document.getElementById("saveConditions").addEventListener("click", () => {
    try {
      const config = readConfig();
      engine.saveConfig(config, localStorage);
      const savedAt = new Date();
      localStorage.setItem("mglsignal.signal-conditions.saved-at.v1", savedAt.toISOString());
      document.getElementById("savedConfigPreview").value = formatSavedConfig(config, savedAt);
      setStatus("Дүрэм, permission тохиргоо энэ browser-т хадгалагдлаа. Cards шинэ нөхцөлийг авна.", "success");
    } catch (error) {
      setStatus(error.message || String(error), "error");
    }
  });

  document.getElementById("resetDefaults").addEventListener("click", () => {
    renderConfig(engine.getDefaultConfig());
    setStatus("Үндсэн дүрэм ачааллаа. Хадгалах товч дарж хадгална уу.", "success");
  });

  document.getElementById("copySavedConfig").addEventListener("click", async () => {
    const preview = document.getElementById("savedConfigPreview");
    if (!preview.value) {
      setStatus("Хуулах үүднээс эхлээд Хадгалах товч дарна уу.", "error");
      return;
    }
    try {
      await navigator.clipboard.writeText(preview.value);
      setStatus("Хадгалагдсан нөхцөл clipboard руу хуулагдлаа.", "success");
    } catch {
      preview.focus();
      preview.select();
      setStatus("Текстийг сонголоо. Гарын хуулалтын товчоор хуулна уу.", "success");
    }
  });

  document.getElementById("testLiveConditions").addEventListener("click", () => {
    try {
      const config = readConfig();
      const market = document.getElementById("testMarket").value;
      const symbol = document.getElementById("testSymbol").value.trim().toUpperCase();
      const interval = document.getElementById("testInterval").value;
      if (!symbol) throw new Error("Ticker хоосон байна.");

      setStatus("Live indicator snapshot тестэлж байна...", "success");
      const preview = document.getElementById("savedConfigPreview");
      preview.value = "";

      const url = new URL("wss://ws.mglsignal.com/ws/indicators");
      url.searchParams.set("market", market);
      url.searchParams.set("symbol", symbol);
      url.searchParams.set("interval", interval);
      url.searchParams.set("include_candles", "1");
      const socket = new WebSocket(url.toString());
      const timeout = window.setTimeout(() => {
        if (socket.readyState < WebSocket.CLOSING) socket.close();
        setStatus("Live snapshot timeout — bridge холболтыг шалгана уу.", "error");
      }, 15000);

      socket.addEventListener("message", (event) => {
        let payload;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }
        if (payload?.type !== "snapshot") return;
        window.clearTimeout(timeout);
        socket.close();

        const candle = Array.isArray(payload.candles)
          ? payload.candles[payload.candles.length - 1]
          : null;
        const description = engine.describeSnapshotRules(
          config,
          payload.indicators,
          candle,
          { market, symbol, interval },
          engine.createPermissionState(config),
        );
        preview.value = formatLiveDiagnostic(description);
        setStatus(description
          ? "Live snapshot шалгалт дууслаа."
          : "VPS indicator snapshot ирсэнгүй.", "success");
      });

      socket.addEventListener("error", () => {
        window.clearTimeout(timeout);
        setStatus("Live bridge холбогдож чадсангүй.", "error");
      });
    } catch (error) {
      setStatus(error.message || String(error), "error");
    }
  });

  try {
    const config = engine.loadConfig(localStorage);
    renderConfig(config);
    const savedAt = localStorage.getItem("mglsignal.signal-conditions.saved-at.v1") || new Date();
    document.getElementById("savedConfigPreview").value = formatSavedConfig(config, savedAt);
  } catch (error) {
    renderConfig(engine.getDefaultConfig());
    setStatus(`Тохиргоог уншиж чадсангүй: ${error.message || error}`, "error");
  }
})();
