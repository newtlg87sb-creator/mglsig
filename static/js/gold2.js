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
  let selectedSymbol = null;
  let liveCandle = null;
  let signalHistory = [];
  let signalSocket = null;
  let signalReconnectTimer = null;
  let signalReconnectDelay = 1000;
  let selectionTimer = null;
  let streamSession = 0;
  let filterStatus = 'ALL';
  let filterDirection = 'ALL';
  let tickerStatus = 'MT5 ticker жагсаалтыг ачаалж байна...';
  let signalStatus = 'Ticker сонгоно уу.';

  const searchInput = document.getElementById('pairSearch');
  const tickerOptions = document.getElementById('mt5TickerOptions');
  const refreshButton = document.getElementById('refreshTickersBtn');
  const gridEl = document.getElementById('signalsGrid');
  const totalEl = document.getElementById('kpiTotal');
  const selectedTickerEl = document.getElementById('kpiSelectedTicker');
  const openCountEl = document.getElementById('kpiOpen');
  const closedCountEl = document.getElementById('kpiClosed');
  const longCountEl = document.getElementById('kpiLong');
  const shortCountEl = document.getElementById('kpiShort');
  const streamStatusEl = document.getElementById('signalStreamStatus');
  const livePriceSymbolEl = document.getElementById('livePriceSymbol');
  const livePriceSourceEl = document.getElementById('livePriceSource');
  const livePriceEl = document.getElementById('livePrice');
  const liveBidEl = document.getElementById('liveBid');
  const liveAskEl = document.getElementById('liveAsk');
  const livePriceTimeEl = document.getElementById('livePriceTime');
  const statusFilterEl = document.getElementById('statusFilter');
  const directionFilterEl = document.getElementById('dirFilter');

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
    const { active } = window.MGLSignalRules.getOpenSignal({
      candle_open_0: open0,
      candle_open_1: open1,
    });
    if (active === 'long') return 'LONG';
    if (active === 'short') return 'SHORT';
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

  function formatPrice(value) {
    if (value === null || value === undefined || value === '') return '--';
    const price = Number(value);
    if (!Number.isFinite(price)) return '--';
    return price.toLocaleString('en-US', {
      maximumFractionDigits: 15,
      useGrouping: true,
    });
  }

  function updateLiveQuote() {
    const candle = Array.isArray(liveCandle) ? liveCandle : null;
    const bid = candle?.[7];
    const ask = candle?.[6];
    const lastPrice = candle?.[4];
    const validBid = bid !== null && bid !== undefined && bid !== ''
      && Number.isFinite(Number(bid));
    const validAsk = ask !== null && ask !== undefined && ask !== ''
      && Number.isFinite(Number(ask));
    const price = validBid ? bid : validAsk ? ask : lastPrice;
    livePriceSymbolEl.textContent = selectedSymbol || '--';
    livePriceEl.textContent = formatPrice(price);
    livePriceSourceEl.textContent = validBid
      ? 'BROKER BID'
      : validAsk ? 'BROKER ASK' : 'CANDLE CLOSE';
    liveAskEl.textContent = formatPrice(ask);
    liveBidEl.textContent = formatPrice(bid);
    livePriceTimeEl.textContent = candle
      ? formatDateTime(candle[0])
      : 'Үнэ хүлээж байна';
  }

  function renderSignalCard(signal, index) {
    const directionClass = signal.direction === 'LONG' ? 'badge-long' : 'badge-short';
    const cardClass = signal.direction === 'LONG' ? 'is-profit' : 'is-loss';
    const statusClass = signal.status === 'OPEN' ? 'badge-open' : 'badge-closed';
    const closedRow = signal.status === 'CLOSED'
      ? `<div class="time-row"><span>Хаагдсан:</span><span class="time-val">${escapeHtml(formatDateTime(signal.closedAt))}</span></div>`
      : '<div class="time-row"><span>Хаагдсан:</span><span class="time-val active-timer">Одоогоор нээлттэй</span></div>';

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
          <span class="pnl-label">Чиглэл</span>
          <div class="pnl-numbers">
            <span class="pnl-pct">${escapeHtml(signal.direction)}</span>
          </div>
        </div>
        <div class="metrics-grid">
          <div class="metric-item">
            <span class="metric-lbl">Төлөв</span>
            <span class="metric-val">${escapeHtml(signal.status)}</span>
          </div>
          <div class="metric-item">
            <span class="metric-lbl">Хугацааны нэгж</span>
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

  function updateSummary() {
    const openCount = signalHistory.filter((signal) => signal.status === 'OPEN').length;
    const closedCount = signalHistory.filter((signal) => signal.status === 'CLOSED').length;
    const longCount = signalHistory.filter((signal) => signal.direction === 'LONG').length;
    const shortCount = signalHistory.filter((signal) => signal.direction === 'SHORT').length;

    totalEl.textContent = String(signalHistory.length);
    selectedTickerEl.textContent = selectedSymbol || 'Ticker сонгоогүй';
    openCountEl.textContent = String(openCount);
    closedCountEl.textContent = String(closedCount);
    longCountEl.textContent = String(longCount);
    shortCountEl.textContent = String(shortCount);
    streamStatusEl.textContent = selectedSymbol ? signalStatus : tickerStatus;
    updateLiveQuote();

    for (const button of statusFilterEl.querySelectorAll('[data-filter]')) {
      const count = button.dataset.filter === 'ALL'
        ? signalHistory.length
        : button.dataset.filter === 'OPEN' ? openCount : closedCount;
      button.textContent = button.dataset.filter === 'ALL'
        ? `Бүгд (${count})`
        : `${button.dataset.filter} (${count})`;
    }
  }

  function renderDashboard() {
    updateSummary();
    if (!selectedSymbol) {
      gridEl.innerHTML = `<div class="empty-state">${escapeHtml(tickerStatus === 'MT5 ticker жагсаалтыг ачаалж байна...'
        ? tickerStatus
        : 'MT5 ticker-ээ сонгосноор тухайн ticker-ийн сүүлийн сигналууд харагдана.')}</div>`;
      return;
    }

    const filtered = signalHistory
      .slice(-MAX_SIGNAL_HISTORY)
      .filter((signal) =>
        (filterStatus === 'ALL' || signal.status === filterStatus)
        && (filterDirection === 'ALL' || signal.direction === filterDirection)
      )
      .reverse();

    if (!filtered.length) {
      gridEl.innerHTML = `<div class="empty-state">${escapeHtml(signalHistory.length
        ? 'Сонгосон шүүлтүүрт тохирох сигнал алга.'
        : signalStatus)}</div>`;
      return;
    }

    gridEl.innerHTML = filtered
      .map((signal, index) => renderSignalCard(signal, index))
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
      signalStatus = `${symbol} — түүх хүлээж байна...`;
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
        liveCandle = candles.length ? candles[candles.length - 1] : null;
        signalHistory = buildSignalHistory(symbol, candles);
        signalStatus = `${symbol} — түүх ачааллаа`;
        signalReconnectDelay = 1000;
        renderDashboard();
        return;
      }

      if (message.type === 'candle') {
        if (Array.isArray(message.candle)) liveCandle = message.candle;
        const ohlc = message.calculated?.ohlc;
        const timestamp = message.candle?.[0];
        if (ohlc && !ohlc.error) {
          const direction = getSignalDirection(ohlc.candle_open_0, ohlc.candle_open_1);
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
      signalStatus = `${symbol} холболт тасарлаа; ${Math.ceil(delay / 1000)} сек дараа дахин холбогдоно`;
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
    liveCandle = null;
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
    tickerStatus = 'MT5 ticker жагсаалт татаж байна...';
    renderDashboard();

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

      tickerStatus = `${symbols.length} MT5 Market Watch ticker бэлэн`;
      renderDashboard();
      if (searchInput.value.trim()) activateSearchSymbol();
    } catch (error) {
      symbols = [];
      tickerOptions.replaceChildren();
      tickerStatus = `MT5 жагсаалтын алдаа: ${error.message || error}`;
      console.error('Could not load MT5 symbols:', error);
      selectSymbol(null);
      renderDashboard();
    } finally {
      isLoading = false;
      refreshButton.disabled = false;
    }
  }

  searchInput.addEventListener('input', () => {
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

  statusFilterEl.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    filterStatus = button.dataset.filter;
    for (const option of statusFilterEl.querySelectorAll('.seg-btn')) {
      option.classList.toggle('active', option === button);
    }
    renderDashboard();
  });

  directionFilterEl.addEventListener('click', (event) => {
    const button = event.target.closest('[data-dir]');
    if (!button) return;
    filterDirection = button.dataset.dir;
    for (const option of directionFilterEl.querySelectorAll('.seg-btn')) {
      option.classList.toggle('active', option === button);
    }
    renderDashboard();
  });

  refreshButton.addEventListener('click', loadSymbols);

  renderDashboard();
  loadSymbols();
});
