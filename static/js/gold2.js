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
  const PROFIT_REFRESH_MS = 5000;
  const PROFIT_ERROR_RETRY_MS = 30000;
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
  let profitCurrency = null;
  let profitRefreshTimer = null;
  let lastProfitRequestAt = 0;
  let profitRequestController = null;
  let profitRequestId = 0;

  const searchInput = document.getElementById('pairSearch');
  const tickerOptions = document.getElementById('mt5TickerOptions');
  const refreshButton = document.getElementById('refreshTickersBtn');
  const gridEl = document.getElementById('signalsGrid');
  const totalEl = document.getElementById('kpiTotal');
  const selectedTickerEl = document.getElementById('kpiSelectedTicker');
  const openCountEl = document.getElementById('kpiOpen');
  const closedCountEl = document.getElementById('kpiClosed');
  const realizedPnlEl = document.getElementById('kpiRealized');
  const floatingPnlEl = document.getElementById('kpiFloating');
  const pnlStatusEl = document.getElementById('pnlStatus');
  const streamStatusEl = document.getElementById('signalStreamStatus');
  const livePriceSymbolEl = document.getElementById('livePriceSymbol');
  const livePriceSourceEl = document.getElementById('livePriceSource');
  const livePriceEl = document.getElementById('livePrice');
  const liveBidEl = document.getElementById('liveBid');
  const liveAskEl = document.getElementById('liveAsk');
  const livePriceTimeEl = document.getElementById('livePriceTime');
  const statusFilterEl = document.getElementById('statusFilter');
  const directionFilterEl = document.getElementById('dirFilter');
  const lotSizeInput = document.getElementById('lotSize');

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

  function toFiniteNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function resetProfit(signal) {
    signal.profit = null;
    signal.profitLot = null;
    signal.profitKey = null;
    signal.profitError = null;
    signal.profitUpdatedAt = 0;
  }

  function recordSignal(history, symbol, direction, timestamp, closePrice) {
    const openedAt = Number(timestamp);
    if (!direction || !Number.isFinite(openedAt)) return;

    const activeSignal = history[history.length - 1];
    if (activeSignal?.status === 'OPEN') {
      if (activeSignal.direction === direction) return;
      activeSignal.status = 'CLOSED';
      activeSignal.closedAt = openedAt;
      activeSignal.closePrice = toFiniteNumber(closePrice);
      resetProfit(activeSignal);
    }

    history.push({
      id: `${symbol}:${openedAt}:${direction}`,
      symbol,
      direction,
      status: 'OPEN',
      openedAt,
      closedAt: null,
      entryPrice: toFiniteNumber(closePrice),
      closePrice: null,
      interval: SIGNAL_INTERVAL,
      profit: null,
      profitLot: null,
      profitKey: null,
      profitError: null,
      profitUpdatedAt: 0,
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
      recordSignal(history, symbol, direction, current?.[0], current?.[4]);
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

  function getLotSize() {
    const lotSize = toFiniteNumber(lotSizeInput.value);
    return lotSize !== null && lotSize > 0 ? lotSize : null;
  }

  function formatMoney(value) {
    if (!Number.isFinite(value)) return '--';
    const amount = value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${amount} ${profitCurrency || ''}`.trim();
  }

  function formatPriceDifference(value) {
    if (!Number.isFinite(value)) return '--';
    const formatted = value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 15,
    });
    return value > 0 ? `+${formatted}` : formatted;
  }

  function getExitPrice(signal) {
    if (signal.status === 'CLOSED') return signal.closePrice;
    const candle = Array.isArray(liveCandle) ? liveCandle : null;
    const quote = toFiniteNumber(signal.direction === 'LONG' ? candle?.[7] : candle?.[6]);
    return quote ?? toFiniteNumber(candle?.[4]);
  }

  function getFloatingPriceDifference(signal) {
    const exitPrice = getExitPrice(signal);
    if (!(signal.entryPrice > 0) || !(exitPrice > 0)) return null;
    return signal.direction === 'LONG'
      ? exitPrice - signal.entryPrice
      : signal.entryPrice - exitPrice;
  }

  function getProfitKey(signal, lotSize, exitPrice) {
    return `${lotSize}|${signal.entryPrice}|${exitPrice}`;
  }

  function updateProfitSummary() {
    const lotSize = getLotSize();
    const closedSignals = signalHistory.filter((signal) => signal.status === 'CLOSED');
    const openSignals = signalHistory.filter((signal) => signal.status === 'OPEN');
    const closedReady = closedSignals.every((signal) =>
      signal.profit !== null && signal.profitLot === lotSize
    );
    const floatingValues = openSignals.map(getFloatingPriceDifference);
    const floatingReady = floatingValues.every((value) => value !== null);
    const hasErrors = closedSignals.some((signal) =>
      signal.profitError && signal.profitLot === lotSize
    );
    const realizedTotal = closedSignals.reduce((total, signal) =>
      total + (signal.profitLot === lotSize && signal.profit !== null ? signal.profit : 0), 0
    );
    const floatingTotal = floatingValues.reduce((total, value) => total + (value ?? 0), 0);

    realizedPnlEl.textContent = closedReady
      ? formatMoney(realizedTotal)
      : hasErrors ? 'Тооцооллын алдаа' : 'Тооцоолж байна...';
    floatingPnlEl.textContent = floatingReady
      ? formatPriceDifference(floatingTotal)
      : 'Live үнэ хүлээж байна';
    realizedPnlEl.classList.toggle('text-profit', closedReady && realizedTotal >= 0);
    realizedPnlEl.classList.toggle('text-loss', closedReady && realizedTotal < 0);
    floatingPnlEl.classList.toggle('text-profit', floatingReady && floatingTotal >= 0);
    floatingPnlEl.classList.toggle('text-loss', floatingReady && floatingTotal < 0);

    if (!lotSize) {
      pnlStatusEl.textContent = 'Lot хэмжээг 0-ээс ихээр оруулна уу';
    } else if (hasErrors) {
      const error = closedSignals.find((signal) =>
        signal.profitError && signal.profitLot === lotSize
      )?.profitError;
      pnlStatusEl.textContent = error || 'MT5 PnL тооцоолол амжилтгүй';
    } else {
      pnlStatusEl.textContent = profitCurrency
        ? `Дүн ${lotSize} lot · ${profitCurrency}`
        : `Дүн ${lotSize} lot · MT5 account currency`;
    }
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
    const exitPrice = getExitPrice(signal);
    const lotSize = getLotSize();
    const isOpen = signal.status === 'OPEN';
    const currentProfit = isOpen
      ? getFloatingPriceDifference(signal)
      : signal.profitLot === lotSize ? signal.profit : null;
    const pnlLabel = isOpen
      ? currentProfit === null ? 'Live үнэ хүлээж байна' : formatPriceDifference(currentProfit)
      : signal.profitError && signal.profitLot === lotSize
        ? signal.profitError
        : currentProfit === null ? 'Тооцоолж байна...' : formatMoney(currentProfit);
    const pnlClass = currentProfit === null ? '' : currentProfit >= 0 ? 'tp-val' : 'sl-val';
    const exitLabel = signal.status === 'CLOSED' ? 'Гарах CLOSE үнэ' : 'Live гарах үнэ';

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
          <span class="pnl-label">${isOpen ? 'Live үнийн зөрүү' : 'Бодит PnL'}</span>
          <div class="pnl-numbers">
            <span class="pnl-pct ${pnlClass}">${escapeHtml(pnlLabel)}</span>
          </div>
        </div>
        <div class="metrics-grid">
          <div class="metric-item">
            <span class="metric-lbl">Орох CLOSE үнэ</span>
            <span class="metric-val">${escapeHtml(formatPrice(signal.entryPrice))}</span>
          </div>
          <div class="metric-item">
            <span class="metric-lbl">${escapeHtml(exitLabel)}</span>
            <span class="metric-val">${escapeHtml(formatPrice(exitPrice))}</span>
          </div>
          <div class="metric-item">
            <span class="metric-lbl">Lot</span>
            <span class="metric-val">${escapeHtml(lotSize === null ? '--' : String(lotSize))}</span>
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

    totalEl.textContent = String(signalHistory.length);
    selectedTickerEl.textContent = selectedSymbol || 'Ticker сонгоогүй';
    openCountEl.textContent = String(openCount);
    closedCountEl.textContent = String(closedCount);
    updateProfitSummary();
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

  function scheduleProfitRefresh(force = false) {
    if (!signalHistory.some((signal) => signal.status === 'CLOSED')) return;
    if (profitRefreshTimer) clearTimeout(profitRefreshTimer);
    const delay = force
      ? 0
      : Math.max(0, PROFIT_REFRESH_MS - (Date.now() - lastProfitRequestAt));
    profitRefreshTimer = setTimeout(() => {
      profitRefreshTimer = null;
      refreshProfit(force);
    }, delay);
  }

  async function refreshProfit(force = false) {
    if (!selectedSymbol) return;
    const lotSize = getLotSize();
    if (lotSize === null) {
      pnlStatusEl.textContent = 'Lot хэмжээг 0-ээс ихээр оруулна уу';
      renderDashboard();
      return;
    }

    if (profitRequestController) {
      if (!force) return;
      profitRequestController.abort();
      profitRequestController = null;
    }

    const now = Date.now();
    const calculations = [];
    for (const signal of signalHistory) {
      if (signal.status !== 'CLOSED') continue;
      const exitPrice = getExitPrice(signal);
      if (!(signal.entryPrice > 0) || !(exitPrice > 0)) {
        signal.profit = null;
        signal.profitLot = lotSize;
        signal.profitKey = null;
        signal.profitError = 'Орох эсвэл гарах үнэ ирээгүй байна';
        signal.profitUpdatedAt = now;
        continue;
      }

      const profitKey = getProfitKey(signal, lotSize, exitPrice);
      const sameCalculation = signal.profitKey === profitKey
        && signal.profitLot === lotSize;
      if (signal.status === 'CLOSED') {
        if (sameCalculation && signal.profit !== null) continue;
        if (sameCalculation && signal.profitError
          && now - signal.profitUpdatedAt < PROFIT_ERROR_RETRY_MS) continue;
      }

      signal.profit = null;
      signal.profitLot = lotSize;
      signal.profitKey = profitKey;
      signal.profitError = null;
      signal.profitUpdatedAt = now;
      calculations.push({
        signal_id: signal.id,
        symbol: signal.symbol,
        direction: signal.direction,
        volume: lotSize,
        entry_price: signal.entryPrice,
        close_price: exitPrice,
      });
    }

    if (!calculations.length) {
      renderDashboard();
      return;
    }

    const requestId = ++profitRequestId;
    const controller = new AbortController();
    profitRequestController = controller;
    lastProfitRequestAt = now;
    try {
      const response = await fetch('/mt5-api/api/profit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({ calculations }),
      });
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error(`MT5 PnL API JSON буцаасангүй (${response.status}).`);
      }
      if (!response.ok) {
        throw new Error(payload.detail || `MT5 PnL API алдаа (${response.status}).`);
      }
      if (requestId !== profitRequestId || selectedSymbol !== calculations[0].symbol) return;
      if (!Array.isArray(payload.results)) {
        throw new Error('MT5 PnL API-ийн хариу буруу форматтай байна.');
      }
      profitCurrency = payload.currency || null;
      const resultsById = new Map(
        payload.results.map((result) => [String(result.signal_id), result])
      );
      for (const calculation of calculations) {
        const signal = signalHistory.find((item) => item.id === calculation.signal_id);
        if (!signal || signal.profitLot !== lotSize
          || signal.profitKey !== getProfitKey(signal, lotSize, getExitPrice(signal))) continue;
        const result = resultsById.get(calculation.signal_id);
        if (!result) {
          signal.profitError = 'MT5 PnL API сигналын үр дүн буцаасангүй';
        } else if (result.error) {
          signal.profitError = String(result.error);
        } else if (toFiniteNumber(result.profit) === null) {
          signal.profitError = 'MT5 PnL API буруу ашгийн утга буцаалаа';
        } else {
          signal.profit = Number(result.profit);
          profitCurrency = result.currency || profitCurrency;
        }
        signal.profitUpdatedAt = Date.now();
      }
    } catch (error) {
      if (error.name !== 'AbortError' && requestId === profitRequestId) {
        const message = error.message || String(error);
        for (const calculation of calculations) {
          const signal = signalHistory.find((item) => item.id === calculation.signal_id);
          if (signal && signal.profitLot === lotSize
            && signal.profitKey === getProfitKey(signal, lotSize, getExitPrice(signal))) {
            signal.profitError = message;
            signal.profitUpdatedAt = Date.now();
          }
        }
        console.error('Could not calculate MT5 signal PnL:', error);
      }
    } finally {
      if (profitRequestController === controller) profitRequestController = null;
      if (requestId === profitRequestId) {
        renderDashboard();
      }
    }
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
        scheduleProfitRefresh();
        return;
      }

      if (message.type === 'candle') {
        if (Array.isArray(message.candle)) liveCandle = message.candle;
        const ohlc = message.calculated?.ohlc;
        const timestamp = message.candle?.[0];
        if (ohlc && !ohlc.error) {
          const direction = getSignalDirection(ohlc.candle_open_0, ohlc.candle_open_1);
          recordSignal(signalHistory, symbol, direction, timestamp, message.candle?.[4]);
        }
        signalStatus = `${symbol} · live`;
        signalReconnectDelay = 1000;
        renderDashboard();
        scheduleProfitRefresh();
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
    if (profitRefreshTimer) clearTimeout(profitRefreshTimer);
    if (profitRequestController) profitRequestController.abort();
    profitRequestController = null;
    profitRequestId += 1;
    lastProfitRequestAt = 0;
    if (signalSocket) signalSocket.close();
    signalSocket = null;
    signalReconnectDelay = 1000;
    selectedSymbol = symbol;
    liveCandle = null;
    signalHistory = [];
    profitCurrency = null;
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

  lotSizeInput.addEventListener('input', () => {
    scheduleProfitRefresh(true);
    renderDashboard();
  });

  refreshButton.addEventListener('click', loadSymbols);

  renderDashboard();
  loadSymbols();
});
