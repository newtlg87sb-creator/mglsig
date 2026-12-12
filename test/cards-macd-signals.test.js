import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

test('cards opens on MACD zero crosses, closes on reversal, and avoids duplicates', () => {
  const html = readFileSync(new URL('../cards.html', import.meta.url), 'utf8');
  const appScript = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .find((match) => !/application\/ld\+json/i.test(match[1]) && match[2].trim())?.[2];
  assert.ok(appScript, 'cards app script exists');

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

  const window = {
    location: { hostname: 'mglsignal.com' },
    setInterval() {},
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
  const localStorage = {
    getItem(key) {
      return storage.get(key) || null;
    },
    setItem(key, value) {
      storage.set(key, value);
    },
  };

  runInNewContext(appScript, {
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
    localStorage,
    async fetch(url) {
      const symbols = String(url).includes('api.binance.com')
        || String(url).includes('fapi.binance.com')
        ? [{ status: 'TRADING', quoteAsset: 'USDT', contractType: 'PERPETUAL', symbol: 'BTCUSDT' }]
        : ['GOLD'];
      return { ok: true, json: async () => ({ symbols }) };
    },
  });

  window.cardUi.receive({
    type: 'snapshot',
    indicators: { macd: { ml1r: '0.3', ml2r: '0.2' }, ohlc: { c0r: '100' } },
  });
  assert.equal(
    getElement('signalsGrid').innerHTML,
    '<div class="empty-state">Сонгосон ticker / filter-д сигнал алга.</div>'
  );

  window.cardUi.receive({
    type: 'snapshot',
    indicators: { macd: { ml1r: '0.3', ml2r: '-0.2' }, ohlc: { c0r: '100' } },
  });
  window.cardUi.receive({
    type: 'snapshot',
    indicators: { macd: { ml1r: '0.3', ml2r: '-0.2' }, ohlc: { c0r: '100' } },
  });
  let cards = getElement('signalsGrid').innerHTML;
  assert.equal((cards.match(/class="signal-card/g) || []).length, 1);
  assert.match(cards, /LONG/);

  window.cardUi.receive({
    type: 'snapshot',
    indicators: { macd: { ml1r: '-0.1', ml2r: '0.2' }, ohlc: { c0r: '98' } },
  });
  cards = getElement('signalsGrid').innerHTML;
  assert.equal((cards.match(/class="signal-card/g) || []).length, 2);
  assert.match(cards, /SHORT/);
  assert.match(cards, /CLOSED/);

  const saved = JSON.parse(storage.get('mglsignal.cards.macd-signals.v1'));
  assert.equal(saved.signals[0].direction, 'SHORT');
  assert.equal(saved.signals[1].status, 'CLOSED');

  const candles = Array.from({ length: 10_000 }, (_, index) => {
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
    count: candles.length,
    candles,
  });
  cards = getElement('signalsGrid').innerHTML;
  assert.equal((cards.match(/class="signal-card/g) || []).length, 100);
  assert.equal(getElement('kpiTotal').textContent, '100');
  const firstCard = cards.slice(0, cards.indexOf('</article>'));
  assert.match(firstCard, /badge-open">OPEN/);
  assert.match(firstCard, /Нээгдсэн:<\/span><span class="time-value">20\d{2}-\d{2}-\d{2} \d{2}:\d{2}/);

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
