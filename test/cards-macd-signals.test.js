import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

test('cards restores condition-rule history and refreshes the latest 100 signals', () => {
  const html = readFileSync(new URL('../cards.html', import.meta.url), 'utf8');
  const appScript = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .find((match) => !/application\/ld\+json/i.test(match[1]) && match[2].trim())?.[2];
  assert.ok(appScript, 'cards app script exists');
  const engineScript = readFileSync(
    new URL('../static/js/signal-conditions.js', import.meta.url),
    'utf8',
  );

  class Element {
    constructor(dataset = {}) {
      this.dataset = dataset;
      this.classList = { toggle() {}, add() {}, remove() {} };
      this.value = '';
      this.textContent = '';
      this.innerHTML = '';
      this.listeners = {};
    }

    addEventListener(name, callback) {
      this.listeners[name] = callback;
    }
    replaceChildren() {}
    append() {}
    blur() {}
    focus() {}
  }

  const elements = new Map();
  const getElement = (id) => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  getElement('market').value = 'spot';
  getElement('pairSearch').value = 'BTCUSDT';
  getElement('interval').value = '1m';
  getElement('lotSize').value = '0.01';

  const filters = ['ALL', 'OPEN', 'CLOSED'].map((filter) => new Element({ filter }));
  const directions = ['ALL', 'LONG', 'SHORT'].map((dir) => new Element({ dir }));
  const storage = new Map();
  const storageApi = {
    getItem(key) {
      return storage.has(key) ? storage.get(key) : null;
    },
    setItem(key, value) {
      storage.set(key, value);
    },
  };
  class WebSocket {
    static instances = [];

    constructor(url) {
      this.url = url;
      this.readyState = 0;
      WebSocket.instances.push(this);
    }
    close() {
      this.readyState = 3;
    }
  }

  const windowListeners = {};
  const window = {
    location: { hostname: 'mglsignal.com' },
    setInterval() {},
    addEventListener(name, callback) {
      windowListeners[name] = callback;
    },
  };
  const document = {
    getElementById: getElement,
    createElement() {
      return new Element();
    },
    querySelector(selector) {
      return selector === 'meta[name="signal-bridge-url"]'
        ? { content: 'wss://ws.mglsignal.com/ws/indicators' }
        : null;
    },
    querySelectorAll(selector) {
      if (selector === '[data-filter]') return filters;
      if (selector === '[data-dir]') return directions;
      return [];
    },
  };
  const appContext = {
    window,
    document,
    URL,
    URLSearchParams,
    Intl,
    Date,
    Math,
    JSON,
    Number,
    String,
    Array,
    Object,
    console,
    WebSocket,
    AbortController,
    setTimeout() {
      return 1;
    },
    clearTimeout() {},
    localStorage: storageApi,
    async fetch(url) {
      const symbols = String(url).includes('api.binance.com')
        || String(url).includes('fapi.binance.com')
        ? [{ status: 'TRADING', quoteAsset: 'USDT', contractType: 'PERPETUAL', symbol: 'BTCUSDT' }]
        : ['GOLD'];
      return { ok: true, json: async () => ({ symbols }) };
    },
  };
  runInNewContext(engineScript, appContext);
  const config = window.MglSignalConditions.getDefaultConfig();
  config.rules.LONG.open.conditions = [
    { field: 'ohlc.c0r', operator: '>', value: 99, connector: null },
  ];
  config.rules.LONG.close = {
    enabled: true,
    conditions: [
      { field: 'ohlc.c0r', operator: '<', value: 99, connector: null },
    ],
  };
  config.rules.SHORT.open.conditions = [
    { field: 'ohlc.c0r', operator: '<', value: 99, connector: null },
  ];
  config.rules.SHORT.close = {
    enabled: true,
    conditions: [
      { field: 'ohlc.c0r', operator: '>', value: 99, connector: null },
    ],
  };
  window.MglSignalConditions.saveConfig(config, storageApi);
  runInNewContext(appScript, appContext);

  const candles = [100, 98, 102, 98].map((close, index) => [
    1_700_000_000_000 + index * 60_000,
    close,
    close + 0.5,
    close - 0.5,
    close,
    1,
  ]);
  const snapshot = {
    type: 'snapshot',
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
    candles,
  };
  window.cardUi.receive(snapshot);
  window.cardUi.receive(snapshot);
  let cards = getElement('signalsGrid').innerHTML;
  assert.equal((cards.match(/class="signal-card/g) || []).length, 4);
  assert.match(cards, /LONG/);
  assert.match(cards, /SHORT/);
  assert.match(cards, /CLOSED/);

  const saved = JSON.parse(storage.get('mglsignal.cards.macd-signals.v1'));
  assert.equal(saved.signals[0].direction, 'SHORT');
  assert.equal(saved.signals[0].status, 'OPEN');

  const historyCandles = Array.from({ length: 10_000 }, (_, index) => {
    const close = 100 + 10 * Math.sin(index * 2 * Math.PI / 150);
    return [
      1_700_000_000_000 + index * 60_000,
      close,
      close + 0.5,
      close - 0.5,
      close,
      1,
    ];
  });
  window.cardUi.receive({
    type: 'snapshot',
    market: 'spot',
    symbol: 'BTCUSDT',
    interval: '1m',
    count: historyCandles.length,
    candles: historyCandles,
  });
  cards = getElement('signalsGrid').innerHTML;
  assert.equal((cards.match(/class="signal-card/g) || []).length, 100);
  assert.equal(getElement('kpiTotal').textContent, '100');
  const firstCard = cards.slice(0, cards.indexOf('</article>'));
  assert.match(firstCard, /badge-open">OPEN/);
  assert.match(firstCard, /Нээгдсэн:<\/span><span class="time-value">20\d{2}-\d{2}-\d{2} \d{2}:\d{2}/);

  const updatedConfig = JSON.parse(JSON.stringify(config));
  updatedConfig.rules.LONG.open.enabled = false;
  updatedConfig.rules.LONG.open.conditions = [];
  updatedConfig.rules.LONG.close.enabled = false;
  updatedConfig.rules.LONG.close.conditions = [];
  updatedConfig.rules.SHORT.open.enabled = false;
  updatedConfig.rules.SHORT.open.conditions = [];
  updatedConfig.rules.SHORT.close.enabled = false;
  updatedConfig.rules.SHORT.close.conditions = [];
  window.MglSignalConditions.saveConfig(updatedConfig, storageApi);
  windowListeners.storage({
    key: window.MglSignalConditions.storageKey,
    newValue: JSON.stringify(updatedConfig),
  });
  assert.equal((getElement('signalsGrid').innerHTML.match(/class="signal-card/g) || []).length, 0);

  const market = getElement('market');
  market.value = 'forex';
  market.listeners.change();
  let streamUrl = new URL(WebSocket.instances.at(-1).url);
  assert.equal(streamUrl.searchParams.get('market'), 'forex');
  assert.equal(streamUrl.searchParams.get('symbol'), 'GOLD');
  assert.equal(streamUrl.searchParams.get('interval'), '1m');
  assert.equal(streamUrl.searchParams.get('include_candles'), '1');

  const interval = getElement('interval');
  interval.value = '15m';
  interval.listeners.change();
  streamUrl = new URL(WebSocket.instances.at(-1).url);
  assert.equal(streamUrl.searchParams.get('market'), 'forex');
  assert.equal(streamUrl.searchParams.get('symbol'), 'GOLD');
  assert.equal(streamUrl.searchParams.get('interval'), '15m');
});
