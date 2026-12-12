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
    select.value = value;
    return select;
  }

  function makeConditionRow(condition) {
    const row = document.createElement("div");
    row.className = "condition-row";
    row.append(
      makeSelect(engine.fields, condition.field, "Indicator эсвэл үнэ"),
      makeSelect(engine.operators, condition.operator, "Харьцуулах оператор"),
    );

    const value = document.createElement("input");
    value.type = "number";
    value.step = "any";
    value.value = String(condition.value);
    value.setAttribute("aria-label", "Харьцуулах утга");
    row.append(value);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Нөхцөл устгах";
    remove.setAttribute("aria-label", "Нөхцөл устгах");
    remove.addEventListener("click", () => {
      row.remove();
      updateAddButton(row.closest("[data-rule-group]"));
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
    document.getElementById("closeOnOpposite").checked = config.closeOnOpposite;

    for (const group of document.querySelectorAll("[data-rule-group]")) {
      const rule = config.rules[group.dataset.ruleGroup];
      const list = group.querySelector("[data-conditions]");
      list.replaceChildren();
      group.querySelector("[data-enabled]").checked = rule.enabled;
      group.querySelector("[data-join]").value = rule.join;
      for (const condition of rule.conditions) {
        list.append(makeConditionRow(condition));
      }
      updateAddButton(group);
    }
  }

  function readConfig() {
    const rules = {};
    for (const group of document.querySelectorAll("[data-rule-group]")) {
      const conditions = Array.from(
        group.querySelector("[data-conditions]").children,
      ).map((row) => ({
        field: row.children[0].value,
        operator: row.children[1].value,
        value: row.children[2].value,
      }));
      rules[group.dataset.ruleGroup] = {
        enabled: group.querySelector("[data-enabled]").checked,
        join: group.querySelector("[data-join]").value,
        conditions,
      };
    }

    return engine.validateConfig({
      version: 1,
      indicators: {
        macdFast: document.getElementById("macdFast").value,
        macdSlow: document.getElementById("macdSlow").value,
        macdSignal: document.getElementById("macdSignal").value,
        rsiPeriod: document.getElementById("rsiPeriod").value,
      },
      closeOnOpposite: document.getElementById("closeOnOpposite").checked,
      rules,
    });
  }

  for (const group of document.querySelectorAll("[data-rule-group]")) {
    group.querySelector("[data-add-condition]").addEventListener("click", () => {
      const list = group.querySelector("[data-conditions]");
      if (list.children.length >= 8) return;
      list.append(makeConditionRow({ field: "close0", operator: ">", value: 0 }));
      updateAddButton(group);
    });
  }

  document.getElementById("saveConditions").addEventListener("click", () => {
    try {
      const config = readConfig();
      engine.saveConfig(config, localStorage);
      setStatus("Нөхцөл энэ browser-т хадгалагдлаа. Cards-г нээж шалгана уу.", "success");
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
