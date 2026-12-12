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
      const group = row.closest("[data-rule-direction]");
      row.remove();
      Array.from(group.querySelector("[data-conditions]").children)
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
      updateAddButton(group);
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

    return engine.validateConfig({
      version: 2,
      indicators: {
        macdFast: document.getElementById("macdFast").value,
        macdSlow: document.getElementById("macdSlow").value,
        macdSignal: document.getElementById("macdSignal").value,
        rsiPeriod: document.getElementById("rsiPeriod").value,
      },
      rules,
    });
  }

  for (const group of document.querySelectorAll("[data-rule-direction]")) {
    group.querySelector("[data-add-condition]").addEventListener("click", () => {
      const list = group.querySelector("[data-conditions]");
      if (list.children.length >= 8) return;
      list.append(makeConditionRow({
        field: "ohlc.c0r",
        operator: ">",
        valueMode: "value",
        value: 0,
        connector: list.children.length ? "AND" : null,
      }, list.children.length));
      updateAddButton(group);
    });
  }

  document.getElementById("saveConditions").addEventListener("click", () => {
    try {
      const config = readConfig();
      engine.saveConfig(config, localStorage);
      setStatus("Дүрмүүд энэ browser-т хадгалагдлаа. Cards шинэ нөхцөлийг авна.", "success");
    } catch (error) {
      setStatus(error.message || String(error), "error");
    }
  });

  document.getElementById("resetDefaults").addEventListener("click", () => {
    renderConfig(engine.getDefaultConfig());
    setStatus("Үндсэн дүрэм ачааллаа. Хадгалах товч дарж хадгална уу.", "success");
  });

  try {
    renderConfig(engine.loadConfig(localStorage));
  } catch (error) {
    renderConfig(engine.getDefaultConfig());
    setStatus(`Тохиргоог уншиж чадсангүй: ${error.message || error}`, "error");
  }
})();
