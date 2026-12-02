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
  let symbols = [];
  let searchQuery = '';
  let isLoading = false;

  const apiBaseInput = document.getElementById('mt5ApiBase');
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
            <span class="badge badge-closed">RULE PENDING</span>
          </div>
        </div>
        <div class="pnl-box">
          <span class="pnl-label">Сигнал</span>
          <span class="pnl-numbers">Дүрэм хүлээгдэж байна</span>
        </div>
        <div class="metrics-grid">
          <div class="metric-item">
            <span class="metric-lbl">Эх үүсвэр</span>
            <span class="metric-val">XM / MT5</span>
          </div>
          <div class="metric-item">
            <span class="metric-lbl">Төлөв</span>
            <span class="metric-val">Зөвхөн ticker</span>
          </div>
        </div>
        <div class="card-footer">
          <div class="time-row">
            <span>Тайлбар:</span>
            <span class="time-val">${description}</span>
          </div>
        </div>
      </article>
    `;
  }

  function renderDashboard() {
    const query = searchQuery.toLowerCase();
    const filtered = symbols.filter((item) =>
      `${item.symbol} ${item.description}`.toLowerCase().includes(query)
    );

    totalEl.textContent = String(symbols.length);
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

  function getApiOrigin() {
    const configured = apiBaseInput.value.trim();
    if (!configured && location.origin === 'null') {
      throw new Error('MT5 API URL оруулна уу. Жишээ: http://VPS-IP:5601');
    }

    const base = new URL(configured || location.origin);
    if (base.protocol !== 'http:' && base.protocol !== 'https:') {
      throw new Error('MT5 API URL http:// эсвэл https://-ээр эхлэх ёстой.');
    }
    return base.origin;
  }

  async function loadSymbols() {
    if (isLoading) return;
    isLoading = true;
    refreshButton.disabled = true;
    statusEl.textContent = 'Холбож байна...';
    statusSubEl.textContent = 'MT5 Market Watch шалгаж байна';

    try {
      const endpoint = new URL('/api/symbols', getApiOrigin());
      const response = await fetch(endpoint, { cache: 'no-store' });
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
    } catch (error) {
      symbols = [];
      tickerOptions.replaceChildren();
      statusEl.textContent = 'Алдаа';
      statusEl.className = 'kpi-value text-loss';
      statusSubEl.textContent = error.message || String(error);
      console.error('Could not load MT5 symbols:', error);
      renderDashboard();
    } finally {
      isLoading = false;
      refreshButton.disabled = false;
    }
  }

  searchInput.addEventListener('input', (event) => {
    searchQuery = event.target.value.trim();
    renderDashboard();
  });
  apiBaseInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') loadSymbols();
  });
  refreshButton.addEventListener('click', loadSymbols);

  renderDashboard();
  loadSymbols();
});
