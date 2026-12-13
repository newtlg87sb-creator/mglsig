import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

const page = readFileSync(
  new URL("../maintool_trade_session.html", import.meta.url),
  "utf8",
);
const script = [...page.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
  .map((match) => match[1])
  .find((content) => content.includes("sessionTranslations"));
assert.ok(script, "trade session inline script should exist");

function renderAt(instant, initialLanguage = "mn") {
  const ids = [...page.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const elements = Object.fromEntries(ids.map((id) => [
    id,
    { textContent: "", className: "" },
  ]));
  let language = initialLanguage;
  const windowObject = {
    setInterval(callback, delay) {
      assert.equal(delay, 1000);
      return 1;
    },
  };
  const FixedDate = class extends Date {
    constructor(...args) {
      super(...(args.length ? args : [instant]));
    }
  };
  runInNewContext(script, {
    Date: FixedDate,
    localStorage: {
      getItem(key) {
        return key === "lang" ? language : null;
      },
    },
    document: {
      getElementById(id) {
        assert.ok(elements[id], `missing page element: ${id}`);
        return elements[id];
      },
    },
    window: windowObject,
  });
  return {
    elements,
    setLanguage(nextLanguage) {
      language = nextLanguage;
      windowObject.changeLang(nextLanguage);
    },
  };
}

test("uses shared site header and footer with its own session logic", () => {
  assert.match(page, /\/static\/js\/header\.js/);
  assert.match(page, /\/static\/js\/footer\.js/);
  assert.match(page, /\/static\/js\/access_control\.js/);
  assert.match(page, /\/static\/main_style\.css/);
  assert.match(page, /<style>[\s\S]*<\/style>/);
  assert.doesNotMatch(page, /market-calculators\.js|maintool_(?:liq|psize|compound)|main_risk\.html/i);
});

test("converts session and killzone hours using winter and summer DST offsets", () => {
  const winter = renderAt("2026-01-05T13:00:00Z").elements;
  assert.equal(winter["session-london-ubt"].textContent, "16:00–01:00 UBT (+1 өдөр)");
  assert.equal(winter["session-new-york-ubt"].textContent, "21:00–06:00 UBT (+1 өдөр)");
  assert.equal(winter["killzone-new-york-ubt"].textContent, "20:00–23:00 UBT");
  assert.equal(winter["session-new-york-status"].textContent, "Нээлттэй");

  const summer = renderAt("2026-07-06T12:00:00Z").elements;
  assert.equal(summer["session-london-ubt"].textContent, "15:00–00:00 UBT (+1 өдөр)");
  assert.equal(summer["session-new-york-ubt"].textContent, "20:00–05:00 UBT (+1 өдөр)");
  assert.equal(summer["killzone-new-york-ubt"].textContent, "19:00–22:00 UBT");
});

test("updates live session statuses when the site language changes", () => {
  const view = renderAt("2026-01-05T13:00:00Z");
  view.setLanguage("en");
  assert.equal(view.elements["session-new-york-status"].textContent, "Open");
  assert.equal(view.elements["forex-market-status"].textContent, "Forex weekly market is open");
});
