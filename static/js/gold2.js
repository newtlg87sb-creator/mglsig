window.tailwind = window.tailwind || {};
window.tailwind.config = {
  theme: {
    extend: {
      colors: {
        brand: {
          dark: '#05070a',
          'dark-blue': '#0f1217',
          gold: '#c5a059',
          border: '#1f242d'
        }
      },
      fontFamily: { inter: ['Inter', 'sans-serif'] }
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const MAX_SYMBOLS = 50;
  const MAX_SIGNAL_HISTORY = 10;
  const SIGNAL_INTERVAL = 'M1';
  let isLoading = false;
  let symbols = [];
  let searchQuery = '';
  let selectedSymbol = null;
  let signalHistory = [];
  let signalSocket = null;
  let signalReconnectTimer = null;
  let signalReconnectDelay = 1000;
  let selectionTimer = null;
  let streamSession = 0;
  let signalStatus = 'Ticker сонгоно уу.';

  const searchInput = document.getElementById('pairSearch');
  const tickerOptions = document.getElementById('mt5TickerOptions');
  const refreshButton = document.getElementById('refreshTickersBtn');
  const gridEl = document.getElementById('signalsGrid');
  const statusEl = document.getElementById('kpiMt5Status');
  const statusSubEl = document.getElementById('kpiMt5Sub');
  const totalEl = document.getElementById('kpiTotal');

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[char]);
  }

  function getSignalDirection(open0, open1) {
    const first = open0 === null || open0 === undefined || open0 === ''
      ? NaN
      : Number(open0);
    const previous = open1 === null || open1 === undefined || open1 === ''
      ? NaN
      : Number(open1);
    if (!Number.isFinite(first) || !Number.isFinite(previous)) return null;
    if (first > previous) return 'LONG';
    if (first < previous) return 'SHORT';
    return null;
  }

  function recordSignal(history, symbol, direction, timestamp) {
    const openedAt = Number(timestamp);
    if (!direction || !Number.isFinite(openedAt)) return;

    const activeSignal = history[history.length - 1];
    if (activeSignal?.status === 'OPEN') {
      if (activeSignal.direction === direction) return;
      activeSignal.status = 'CLOSED';
      activeSignal.closedAt = openedAt;
    }

    history.push({
      symbol,
      direction,
      status: 'OPEN',
      openedAt,
      closedAt: null,
      interval: SIGNAL_INTERVAL,
    });
    if (history.length > MAX_SIGNAL_HISTORY) {
      history.splice(0, history.length - MAX_SIGNAL_HISTORY);
    }
  }

  function buildSignalHistory(symbol, candles) {
    const history = [];
    for (let index = 1; index < candles.length; index += 1) {
      const current = candles[index];
      const previous = candles[index - 1];
      const direction = getSignalDirection(current?.[1], previous?.[1]);
      recordSignal(history, symbol, direction, current?.[0]);
    }
    return history;
  }

  function formatDateTime(timestamp) {
    const date = new Date(Number(timestamp));
    if (!Number.isFinite(date.getTime())) return '-';
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function renderTickerCard(item, index) {
    const symbol = escapeHtml(item.symbol);
    const description = escapeHtml(item.description || 'Market Watch ticker');
    const number = String(index + 1).padStart(2, '0');

    return `
      <article class="signal-card" data-symbol="${symbol}">
        <div class="card-header">
          <div class="pair-group">
            <span class="signal-id">#${number}</span>
            <span class="pair-name">${symbol}</span>
          </div>
          <div class="badges-group">
            <span class="badge badge-closed">TICKER</span>
          </div>
        </div>
        <div class="pnl-box">
          <span class="pnl-label">Сигналын түүх</span>
          <span class="pnl-numbers">Ticker сонгоно уу</span>
        </div>
        <div class="card-footer">
          <div class="time-row">
            <span>Эх үүсвэр:</span>
            <span class="time-val">${description}</span>
          </div>
        </div>
      </article>
    `;
  }

  function renderSignalCard(signal, index) {
    const directionClass = signal.direction === 'LONG' ? 'badge-long' : 'badge-short';
    const cardClass = signal.direction === 'LONG' ? 'is-profit' : 'is-loss';
    const statusClass = signal.status === 'OPEN' ? 'badge-open' : 'badge-closed';
    const closedRow = signal.status === 'CLOSED'
      ? `<div class="time-row"><span>Хаагдсан:</span><span class="time-val">${escapeHtml(formatDateTime(signal.closedAt))}</span></div>`
      : '<div class="time-row"><span>Хаагдсан:</span><span class="time-val active-timer">Одоогоор нээлттэй</span></div>';
    const condition = signal.direction === 'LONG'
      ? 'candle_open_0 &gt; candle_open_1'
      : 'candle_open_0 &lt; candle_open_1';

    return `
      <article class="signal-card ${cardClass}">
        <div class="card-header">
          <div class="pair-group">
            <span class="signal-id">#${String(index + 1).padStart(2, '0')}</span>
            <span class="pair-name">${escapeHtml(signal.symbol)}</span>
          </div>
          <div class="badges-group">
            <span class="badge ${directionClass}">${escapeHtml(signal.direction)}</span>
            <span class="badge ${statusClass}">${escapeHtml(signal.status)}</span>
          </div>
        </div>
        <div class="pnl-box">
          <span class="pnl-label">Сигнал</span>
          <span class="pnl-numbers">${escapeHtml(signal.direction)}</span>
        </div>
        <div class="metrics-grid">
          <div class="metric-item">
            <span class="metric-lbl">Дүрэм</span>
            <span class="metric-val">${condition}</span>
          </div>
          <div class="metric-item">
            <span class="metric-lbl">Interval</span>
            <span class="metric-val">${escapeHtml(signal.interval)}</span>
          </div>
        </div>
        <div class="card-footer">
          <div class="time-row">
            <span>Нээгдсэн:</span>
            <span class="time-val">${escapeHtml(formatDateTime(signal.openedAt))}</span>
          </div>
          ${closedRow}
        </div>
      </article>
    `;
  }

  function renderDashboard() {
    totalEl.textContent = String(symbols.length);

    if (selectedSymbol) {
      const recentSignals = signalHistory.slice(-MAX_SIGNAL_HISTORY).reverse();
      gridEl.innerHTML = recentSignals.length
        ? recentSignals.map(renderSignalCard).join('')
        : `<div class="empty-state">${escapeHtml(signalStatus)}</div>`;
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = symbols.filter((item) =>
      `${item.symbol} ${item.description}`.toLowerCase().includes(query)
    );

    if (!filtered.length) {
      const message = symbols.length
        ? 'Хайлтад тохирох XM ticker олдсонгүй.'
        : 'MT5 Market Watch ticker жагсаалтыг хүлээж байна.';
      gridEl.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
      return;
    }

    gridEl.innerHTML = filtered
      .map((item, index) => renderTickerCard(item, index))
      .join('');
  }

  function connectSignalStream(symbol, session) {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const query = new URLSearchParams({
      market: 'forex',
      symbol,
      interval: SIGNAL_INTERVAL,
    });
    let socket;
    try {
      socket = new WebSocket(`${protocol}//${location.host}/api/candles-ws?${query}`);
    } catch (error) {
      signalStatus = `WebSocket эхлүүлж чадсангүй: ${error.message || error}`;
      renderDashboard();
      return;
    }

    signalSocket = socket;
    socket.addEventListener('open', () => {
      if (session !== streamSession) return;
      signalStatus = `${symbol} — history хүлээж байна...`;
      renderDashboard();
    });

    socket.addEventListener('message', (event) => {
      if (session !== streamSession) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch (error) {
        signalStatus = `WebSocket JSON алдаа: ${error.message || error}`;
        renderDashboard();
        return;
      }

      if (message.type === 'error') {
        signalStatus = `Server алдаа: ${message.error || 'Unknown error'}`;
        renderDashboard();
        return;
      }

      if (message.type === 'snapshot') {
        const candles = Array.isArray(message.candles) ? message.candles : [];
        signalHistory = buildSignalHistory(symbol, candles);
        signalStatus = `${candles.length.toLocaleString()} candle-оос сигналын түүх тооцлоо.`;
        signalReconnectDelay = 1000;
        renderDashboard();
        return;
      }

      if (message.type === 'candle') {
        const ohlc = message.calculated?.ohlc;
        const timestamp = message.candle?.[0];
        if (ohlc && !ohlc.error) {
          const direction = getSignalDirection(
            ohlc.candle_open_0,
            ohlc.candle_open_1
          );
          recordSignal(signalHistory, symbol, direction, timestamp);
        }
        signalStatus = `${symbol} · live`;
        signalReconnectDelay = 1000;
        renderDashboard();
      }
    });

    socket.addEventListener('error', () => {
      if (session !== streamSession) return;
      signalStatus = `${symbol} WebSocket холболтын алдаа`;
      renderDashboard();
    });

    socket.addEventListener('close', () => {
      if (session !== streamSession) return;
      signalSocket = null;
      const delay = signalReconnectDelay;
      signalReconnectDelay = Math.min(signalReconnectDelay * 2, 30000);
      signalStatus = `${symbol} холболт тасарлаа; ${Math.ceil(delay / 1000)} сек дараа дахин холбогдоно.`;
      renderDashboard();
      signalReconnectTimer = setTimeout(
        () => connectSignalStream(symbol, session),
        delay
      );
    });
  }

  function selectSymbol(symbol) {
    if (selectedSymbol === symbol && (symbol === null || signalSocket)) return;
    streamSession += 1;
    const session = streamSession;
    if (signalReconnectTimer) clearTimeout(signalReconnectTimer);
    if (signalSocket) signalSocket.close();
    signalSocket = null;
    signalReconnectDelay = 1000;
    selectedSymbol = symbol;
    signalHistory = [];
    signalStatus = symbol ? `${symbol} холбогдож байна...` : 'Ticker сонгоно уу.';
    renderDashboard();
    if (symbol) connectSignalStream(symbol, session);
  }

  function findExactSymbol() {
    const query = searchInput.value.trim().toUpperCase();
    if (!query) return null;
    return symbols.find((item) => item.symbol.toUpperCase() === query)?.symbol || null;
  }

  function activateSearchSymbol() {
    if (selectionTimer) clearTimeout(selectionTimer);
    selectSymbol(findExactSymbol());
  }

  async function loadSymbols() {
    if (isLoading) return;
    isLoading = true;
    refreshButton.disabled = true;
    statusEl.textContent = 'Холбож байна...';
    statusSubEl.textContent = 'MT5 Market Watch шалгаж байна';

    try {
      const response = await fetch('/mt5-api/api/symbols', { cache: 'no-store' });
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error(`API JSON буцаасангүй (${response.status}).`);
      }

      if (!response.ok) {
        throw new Error(payload.detail || `MT5 API алдаа (${response.status}).`);
      }
      if (!Array.isArray(payload.symbols)) {
        throw new Error('MT5 API-ийн symbols жагсаалт буруу форматтай байна.');
      }

      symbols = payload.symbols
        .map((item) => typeof item === 'string'
          ? { symbol: item, description: '' }
          : { symbol: String(item.symbol || ''), description: String(item.description || '') })
        .filter((item) => item.symbol)
        .slice(0, MAX_SYMBOLS);

      if (!symbols.length) {
        throw new Error('MT5 Market Watch-д харагдах symbol олдсонгүй.');
      }

      tickerOptions.replaceChildren();
      for (const item of symbols) {
        const option = document.createElement('option');
        option.value = item.symbol;
        option.label = item.description || item.symbol;
        tickerOptions.append(option);
      }

      statusEl.textContent = 'Холбогдсон';
      statusEl.className = 'kpi-value text-profit';
      statusSubEl.textContent = `${symbols.length} MT5 Market Watch ticker`;
      renderDashboard();
      if (searchInput.value.trim()) activateSearchSymbol();
    } catch (error) {
      symbols = [];
      tickerOptions.replaceChildren();
      statusEl.textContent = 'Алдаа';
      statusEl.className = 'kpi-value text-loss';
      statusSubEl.textContent = error.message || String(error);
      console.error('Could not load MT5 symbols:', error);
      selectSymbol(null);
      renderDashboard();
    } finally {
      isLoading = false;
      refreshButton.disabled = false;
    }
  }

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim();
    renderDashboard();
    if (selectionTimer) clearTimeout(selectionTimer);
    const exactSymbol = findExactSymbol();
    if (!exactSymbol) {
      selectSymbol(null);
      return;
    }
    selectionTimer = setTimeout(() => selectSymbol(exactSymbol), 300);
  });
  searchInput.addEventListener('change', activateSearchSymbol);
  searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') activateSearchSymbol();
  });
  refreshButton.addEventListener('click', loadSymbols);

  renderDashboard();
  loadSymbols();
});
