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
/**
     * ============================================================================
     * MODULAR ALGORITHMIC SIGNAL DATA & RENDER ENGINE
     * Та өөрийн REST API эсвэл WebSocket-оос ирэх JSON өгөгдлийг `signalsData` массивт
     * шууд оноож `renderDashboard()` функцийг дуудахад хангалттай.
     * ============================================================================
     */

    const PAIRS_CONFIG = [
      { symbol: 'XAUUSD', base: 2745.50, decimals: 2, lotMultiplier: 10 },
      { symbol: 'BTCUSDT', base: 94250.00, decimals: 2, lotMultiplier: 0.05 },
      { symbol: 'ETHUSDT', base: 3380.40, decimals: 2, lotMultiplier: 0.8 },
      { symbol: 'SOLUSDT', base: 218.65, decimals: 2, lotMultiplier: 12 },
      { symbol: 'EURUSD', base: 1.05420, decimals: 5, lotMultiplier: 10000 },
      { symbol: 'GBPUSD', base: 1.26840, decimals: 5, lotMultiplier: 10000 },
      { symbol: 'NAS100', base: 21140.5, decimals: 1, lotMultiplier: 1 },
      { symbol: 'USDJPY', base: 153.420, decimals: 3, lotMultiplier: 15 },
      { symbol: 'XRPUSDT', base: 2.3450, decimals: 4, lotMultiplier: 1000 },
      { symbol: 'BNBUSDT', base: 654.20, decimals: 2, lotMultiplier: 3 }
    ];

    // Огноо форматлагч: YYYY-MM-DD HH:mm
    function formatDateTime(dateObj) {
      const pad = (n) => String(n).padStart(2, '0');
      const y = dateObj.getFullYear();
      const m = pad(dateObj.getMonth() + 1);
      const d = pad(dateObj.getDate());
      const hh = pad(dateObj.getHours());
      const mm = pad(dateObj.getMinutes());
      return `${y}-${m}-${d} ${hh}:${mm}`;
    }

    // Нийт 50 сигнал (5 карт × 10 мөр) үүсгэх функц
    function generateInitialSignals(count = 50) {
      const now = new Date();
      const list = [];

      for (let i = 0; i < count; i++) {
        const cfg = PAIRS_CONFIG[i % PAIRS_CONFIG.length];
        const direction = (i * 7 + 3) % 2 === 0 ? 'LONG' : 'SHORT';
        // Эхний 14 сигналыг OPEN, үлдсэн 36 сигналыг CLOSED төлөвтэй үүсгэе
        const status = i < 14 ? 'OPEN' : 'CLOSED';

        // Entry ханш (жижиг хэлбэлзэлтэй)
        const variance = (Math.sin(i * 1.7) * 0.012);
        const entryPrice = Number((cfg.base * (1 + variance)).toFixed(cfg.decimals));

        // TP болон SL тооцоолол (1 : 2.2 Risk/Reward харьцаатай)
        const slDistance = entryPrice * 0.0085; // 0.85% эрсдэл
        const tpDistance = entryPrice * 0.0195; // 1.95% зорилт

        const stopLoss = direction === 'LONG'
          ? Number((entryPrice - slDistance).toFixed(cfg.decimals))
          : Number((entryPrice + slDistance).toFixed(cfg.decimals));

        const takeProfit = direction === 'LONG'
          ? Number((entryPrice + tpDistance).toFixed(cfg.decimals))
          : Number((entryPrice - tpDistance).toFixed(cfg.decimals));

        // Одоогийн эсвэл Хаагдсан ханш ба PnL
        let currentOrClosePrice;
        if (status === 'CLOSED') {
          // 76% Win rate-тэй байхаар бодит түүх үүсгэх
          const isWin = (i % 4 !== 0);
          if (isWin) {
            // TP хүрсэн эсвэл TP-д ойрхон хаагдсан
            const factor = 0.85 + ((i % 3) * 0.075);
            currentOrClosePrice = direction === 'LONG'
              ? entryPrice + tpDistance * factor
              : entryPrice - tpDistance * factor;
          } else {
            // SL хүрсэн
            currentOrClosePrice = stopLoss;
          }
        } else {
          // OPEN үеийн амьд ханш
          const liveMove = Math.cos(i * 2.1) * 0.011;
          currentOrClosePrice = entryPrice * (1 + liveMove);
        }

        currentOrClosePrice = Number(currentOrClosePrice.toFixed(cfg.decimals));

        // Цагийн мэдээлэл (Нээгдсэн & Хаагдсан)
        const openedMinutesAgo = (i + 1) * 38 + (i % 5) * 14;
        const openedDate = new Date(now.getTime() - openedMinutesAgo * 60000);
        const openedAtStr = formatDateTime(openedDate);

        let closedAtStr = null;
        let durationMinutes = openedMinutesAgo;

        if (status === 'CLOSED') {
          durationMinutes = 25 + ((i * 19) % 210);
          const closedDate = new Date(openedDate.getTime() + durationMinutes * 60000);
          closedAtStr = formatDateTime(closedDate > now ? now : closedDate);
        }

        const signalObj = {
          id: `SIG-${String(1050 - i).padStart(4, '0')}`,
          pair: cfg.symbol,
          decimals: cfg.decimals,
          lotMultiplier: cfg.lotMultiplier,
          direction,
          status,
          entry: entryPrice,
          currentPrice: currentOrClosePrice,
          tp: takeProfit,
          sl: stopLoss,
          openedAt: openedAtStr,
          closedAt: closedAtStr,
          durationMinutes,
          pnlPct: 0,
          pnlUsd: 0
        };

        recalculatePnl(signalObj);
        list.push(signalObj);
      }

      return list;
    }

    // Ашиг / Алдагдал (% болон $) тооцоолох туслах функц
    function recalculatePnl(sig) {
      const diff = sig.direction === 'LONG'
        ? (sig.currentPrice - sig.entry)
        : (sig.entry - sig.currentPrice);

      const pct = (diff / sig.entry) * 100;
      // Жишээ позиц хэмжээ ($10,000 notional exposure дээр үндэслэсэн USD ашиг)
      const usd = (diff / sig.entry) * 10000;

      sig.pnlPct = Number(pct.toFixed(2));
      sig.pnlUsd = Number(usd.toFixed(2));
    }

    // Хугацааг уншигдахуйц болгох (жнь: 2ц 15м)
    function formatDuration(mins) {
      if (mins < 60) return `${mins}м`;
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return `${h}ц ${m}м`;
    }

    // Аппликейшны төлөв (State)
    let signalsData = generateInitialSignals(50);
    let filterStatus = 'ALL';
    let filterDir = 'ALL';
    let searchQuery = '';
    let isSimulating = true;

    // DOM Элементүүд
    const gridEl = document.getElementById('signalsGrid');

    // Нэг ширхэг картны HTML үүсгэх
    function createCardHTML(sig, flashClass = '') {
      const isProfit = sig.pnlPct >= 0;
      const statusClass = isProfit ? 'is-profit' : 'is-loss';
      const pnlColorClass = isProfit ? 'text-profit' : 'text-loss';
      const sign = isProfit ? '+' : '';

      const dirBadge = sig.direction === 'LONG'
        ? '<span class="badge badge-long">LONG</span>'
        : '<span class="badge badge-short">SHORT</span>';

      const statusBadge = sig.status === 'OPEN'
        ? '<span class="badge badge-open">OPEN</span>'
        : '<span class="badge badge-closed">CLOSED</span>';

      const priceLabel = sig.status === 'OPEN' ? 'Одоогийн ханш' : 'Хаагдсан ханш';

      const closedRowHTML = sig.status === 'CLOSED'
        ? `<div class="time-row">
             <span>Хаагдсан:</span>
             <span class="time-val">${sig.closedAt} (${formatDuration(sig.durationMinutes)})</span>
           </div>`
        : `<div class="time-row">
             <span>Төлөв / Хугацаа:</span>
             <span class="time-val active-timer">Идэвхтэй • ${formatDuration(sig.durationMinutes)}</span>
           </div>`;

      return `
        <article class="signal-card ${statusClass} ${flashClass}" id="card-${sig.id}">
          <!-- Card Header -->
          <div class="card-header">
            <div class="pair-group">
              <span class="signal-id">#${sig.id.split('-')[1]}</span>
              <span class="pair-name">${sig.pair}</span>
            </div>
            <div class="badges-group">
              ${dirBadge}
              ${statusBadge}
            </div>
          </div>

          <!-- PnL Summary Box -->
          <div class="pnl-box">
            <span class="pnl-label">Ашиг / PnL</span>
            <div class="pnl-numbers ${pnlColorClass}">
              <span class="pnl-pct">${sign}${sig.pnlPct.toFixed(2)}%</span>
              <span class="pnl-usd">(${sign}$${Math.abs(sig.pnlUsd).toFixed(2)})</span>
            </div>
          </div>

          <!-- Entry / Current / TP / SL Metrics -->
          <div class="metrics-grid">
            <div class="metric-item">
              <span class="metric-lbl">Entry (Нээсэн)</span>
              <span class="metric-val">${sig.entry.toFixed(sig.decimals)}</span>
            </div>
            <div class="metric-item">
              <span class="metric-lbl">${priceLabel}</span>
              <span class="metric-val ${pnlColorClass}">${sig.currentPrice.toFixed(sig.decimals)}</span>
            </div>
            <div class="metric-item">
              <span class="metric-lbl">Take Profit (TP)</span>
              <span class="metric-val tp-val">${sig.tp.toFixed(sig.decimals)}</span>
            </div>
            <div class="metric-item">
              <span class="metric-lbl">Stop Loss (SL)</span>
              <span class="metric-val sl-val">${sig.sl.toFixed(sig.decimals)}</span>
            </div>
          </div>

          <!-- Opened & Closed Timestamps -->
          <div class="card-footer">
            <div class="time-row">
              <span>Нээгдсэн:</span>
              <span class="time-val">${sig.openedAt}</span>
            </div>
            ${closedRowHTML}
          </div>
        </article>
      `;
    }

    // KPI самбарыг шинэчлэх
    function updateSummaryKPIs() {
      const total = signalsData.length;
      const openCount = signalsData.filter(s => s.status === 'OPEN').length;
      const closedSignals = signalsData.filter(s => s.status === 'CLOSED');
      const closedCount = closedSignals.length;

      const winCount = signalsData.filter(s => s.pnlPct > 0).length;
      const lossCount = total - winCount;
      const winRate = total > 0 ? ((winCount / total) * 100).toFixed(1) : '0.0';

      const totalUsd = signalsData.reduce((acc, s) => acc + s.pnlUsd, 0);
      const totalPct = signalsData.reduce((acc, s) => acc + s.pnlPct, 0);

      document.getElementById('kpiTotal').textContent = total;
      document.getElementById('kpiOpen').textContent = openCount;
      document.getElementById('kpiClosed').textContent = closedCount;
      document.getElementById('kpiWinRate').textContent = `${winRate}%`;
      document.getElementById('kpiWinSub').textContent = `${winCount} ашигтай / ${lossCount} алдагдалтай`;

      const pnlEl = document.getElementById('kpiTotalPnl');
      const pctEl = document.getElementById('kpiTotalPct');
      const isPos = totalUsd >= 0;

      pnlEl.className = `kpi-value ${isPos ? 'text-profit' : 'text-loss'}`;
      pnlEl.textContent = `${isPos ? '+' : '-'}$${Math.abs(totalUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      pctEl.textContent = `${totalPct >= 0 ? '+' : ''}${totalPct.toFixed(2)}% нийт хуримтлагдсан`;
    }

    // Бүх картуудыг шүүлтүүрийн дагуу зурах
    function renderDashboard(flashedIds = {}) {
      const filtered = signalsData.filter(sig => {
        const matchStatus = filterStatus === 'ALL' || sig.status === filterStatus;
        const matchDir = filterDir === 'ALL' || sig.direction === filterDir;
        const matchSearch = !searchQuery || sig.pair.toLowerCase().includes(searchQuery.toLowerCase());
        return matchStatus && matchDir && matchSearch;
      });

      if (filtered.length === 0) {
        gridEl.innerHTML = `<div class="empty-state">Таны хайсан шүүлтүүрт тохирох сигнал олдсонгүй.</div>`;
      } else {
        gridEl.innerHTML = filtered
          .map(sig => createCardHTML(sig, flashedIds[sig.id] || ''))
          .join('');
      }

      updateSummaryKPIs();

    }

    // Бодит цагийн ханш хөдөлж буй симуляц (Зөвхөн OPEN сигналууд дээр)
    function tickLivePrices() {
      if (!isSimulating) return;

      const openSignals = signalsData.filter(s => s.status === 'OPEN');
      if (openSignals.length === 0) return;

      const flashedIds = {};
      // Нэг удаагийн шинэчлэлтээр 3-5 нээлттэй сигналын ханш хөдөлнө
      const updatesCount = Math.min(4, openSignals.length);

      for (let i = 0; i < updatesCount; i++) {
        const randIdx = Math.floor(Math.random() * openSignals.length);
        const sig = openSignals[randIdx];
        const prevPnl = sig.pnlPct;

        // ±0.18% хүртэл санамсаргүй хэлбэлзэл
        const deltaPct = (Math.random() - 0.48) * 0.0032;
        sig.currentPrice = Number((sig.currentPrice * (1 + deltaPct)).toFixed(sig.decimals));
        recalculatePnl(sig);

        flashedIds[sig.id] = sig.pnlPct >= prevPnl ? 'flash-up' : 'flash-down';
      }

      renderDashboard(flashedIds);
    }

    // Event Listeners (Шүүлтүүр ба Хайлт)
    document.getElementById('statusFilter').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      document.querySelectorAll('#statusFilter .seg-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filterStatus = btn.dataset.filter;
      renderDashboard();
    });

    document.getElementById('dirFilter').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      document.querySelectorAll('#dirFilter .seg-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filterDir = btn.dataset.dir;
      renderDashboard();
    });

    document.getElementById('pairSearch').addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderDashboard();
    });

    const liveSimBtn = document.getElementById('liveSimBtn');
    const liveSimText = document.getElementById('liveSimText');
    liveSimBtn.addEventListener('click', () => {
      isSimulating = !isSimulating;
      liveSimBtn.classList.toggle('running', isSimulating);
      liveSimText.textContent = isSimulating ? 'Live Feed: Идэвхтэй' : 'Live Feed: Зогссон';
    });

    // Анхны зураглал болон 2.5 секунд тутамд шинэчлэх давталт
    renderDashboard();
    setInterval(tickLivePrices, 2500);
});
