(() => {
    "use strict";

    const root = document.getElementById("btc-invest-dashboard");
    if (!root) return;

    const get = id => document.getElementById(id);
    const margin = 1000;
    const leverage = 20;
    const rows = get("invest-signal-rows");
    const dataStatus = get("invest-data-status");
    const liveStatus = get("invest-stat-live");

    function formatPrice(value) {
        if (!Number.isFinite(value)) return "—";
        const digits = value >= 1000 ? 2 : value >= 1 ? 4 : 6;
        return "$" + value.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: digits
        });
    }

    function formatPercent(value) {
        return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
    }

    function formatDate(timestamp) {
        return new Intl.DateTimeFormat("mn-MN", {
            timeZone: "Asia/Ulaanbaatar",
            year: "numeric",
            month: "short",
            day: "2-digit"
        }).format(new Date(timestamp));
    }

    function setLoadError(loadingId, message) {
        const loading = get(loadingId);
        loading.dataset.state = "error";
        loading.textContent = message;
        console.error(message);
    }

    function setLoadComplete(loadingId, contentId) {
        get(loadingId).hidden = true;
        get(contentId).hidden = false;
    }

    function updatePnl(signal, currentPrice) {
        const empty = get("invest-pnl-empty");
        const content = get("invest-pnl-content");
        if (!signal || !Number.isFinite(currentPrice) || !Number.isFinite(signal.price) || signal.price <= 0) {
            empty.hidden = false;
            content.hidden = true;
            return;
        }

        const isBuy = signal.type === "BUY";
        const pnlPercent = ((currentPrice - signal.price) / signal.price) *
            (isBuy ? 1 : -1) * leverage * 100;
        const pnlUsd = margin * pnlPercent / 100;
        const badge = get("invest-pnl-badge");

        empty.hidden = true;
        content.hidden = false;
        badge.className = `invest-signal-badge ${isBuy ? "buy" : "sell"}`;
        badge.textContent = isBuy ? "▲ Golden Cross" : "▼ Death Cross";
        get("invest-pnl-entry").textContent = formatPrice(signal.price);
        get("invest-pnl-profit").textContent =
            `${pnlUsd >= 0 ? "+" : "−"}$${Math.abs(pnlUsd).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        get("invest-pnl-profit").style.color = pnlUsd >= 0 ? "#4adea6" : "#fb8181";
        get("invest-pnl-percent").textContent = `${formatPercent(pnlPercent)} · 20x`;
        get("invest-pnl-percent").style.color = pnlUsd >= 0 ? "#4adea6" : "#fb8181";
    }

    function renderSignalTable(signals, currentPrice) {
        rows.replaceChildren();
        if (!signals.length) {
            const row = rows.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 4;
            cell.className = "invest-table-empty";
            cell.textContent = "Сонгосон timeframe-д сигнал олдсонгүй";
            return;
        }

        signals.slice(-20).reverse().forEach(signal => {
            const row = rows.insertRow();
            const typeCell = row.insertCell();
            const type = document.createElement("span");
            const isBuy = signal.type === "BUY";
            type.className = `invest-table-type ${isBuy ? "buy" : "sell"}`;
            type.textContent = isBuy ? "▲ Golden Cross" : "▼ Death Cross";
            typeCell.appendChild(type);
            row.insertCell().textContent = formatPrice(signal.price);
            row.insertCell().textContent = formatDate(signal.time);

            const pnlPercent = ((currentPrice - signal.price) / signal.price) *
                (isBuy ? 1 : -1) * leverage * 100;
            const pnlUsd = margin * pnlPercent / 100;
            const pnlCell = row.insertCell();
            pnlCell.textContent =
                `${pnlUsd >= 0 ? "+" : "−"}$${Math.abs(pnlUsd).toFixed(0)} (${formatPercent(pnlPercent)})`;
            pnlCell.style.color = pnlUsd >= 0 ? "#4adea6" : "#fb8181";
        });
    }

    function updateFromChart(event) {
        const detail = event.detail || {};
        const candles = detail.candles;
        if (!Array.isArray(candles) || candles.length === 0) {
            dataStatus.textContent = "Өгөгдөл ачаалж байна";
            liveStatus.dataset.state = "";
            get("invest-symbol").textContent = detail.symbol || "—";
            get("invest-market-interval").textContent =
                `${detail.market === "futures" ? "Futures" : "Spot"} · ${detail.interval || "—"}`;
            get("invest-price").textContent = "—";
            get("invest-change").textContent = "24 цагийн өөрчлөлт —";
            get("invest-signal-count").textContent = "0";
            get("invest-last-signal").textContent = "Одоогоор сигнал алга";
            updatePnl(null, NaN);
            renderSignalTable([], NaN);
            return;
        }

        const latest = candles[candles.length - 1];
        const currentPrice = Number(latest[4]);
        const signals = Array.isArray(detail.signals) ? detail.signals : [];
        const lastSignal = signals[signals.length - 1] || null;

        get("invest-symbol").textContent = detail.symbol || "—";
        get("invest-price").textContent = formatPrice(currentPrice);
        get("invest-market-interval").textContent =
            `${detail.market === "futures" ? "Futures" : "Spot"} · ${detail.interval || "—"}`;

        const changeElement = get("invest-change");
        const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
        if (Number(candles[0][0]) > dayAgo) {
            changeElement.textContent = "24 цагийн түүх дутуу";
            changeElement.style.color = "";
        } else {
            let reference = Number(candles[0][1]);
            for (let index = candles.length - 1; index >= 0; index--) {
                if (Number(candles[index][0]) <= dayAgo) {
                    reference = Number(candles[index][4]);
                    break;
                }
            }
            const change = reference > 0 ? (currentPrice - reference) / reference * 100 : 0;
            changeElement.textContent = `24 цагийн өөрчлөлт ${formatPercent(change)}`;
            changeElement.style.color = change >= 0 ? "#4adea6" : "#fb8181";
        }

        get("invest-signal-count").textContent = String(signals.length);
        const lastSignalElement = get("invest-last-signal");
        lastSignalElement.textContent = lastSignal
            ? `${lastSignal.type === "BUY" ? "Golden Cross" : "Death Cross"} · ${formatDate(lastSignal.time)}`
            : "Одоогоор сигнал алга";
        lastSignalElement.style.color = lastSignal
            ? (lastSignal.type === "BUY" ? "#4adea6" : "#fb8181")
            : "";

        dataStatus.textContent = "ШУУД шинэчлэгдэж байна";
        liveStatus.dataset.state = "live";
        updatePnl(lastSignal, currentPrice);
        renderSignalTable(signals, currentPrice);
    }

    async function loadFearGreed() {
        try {
            const response = await fetch("https://api.alternative.me/fng/?limit=1");
            if (!response.ok) throw new Error(`Fear & Greed хүсэлт амжилтгүй (HTTP ${response.status}).`);
            const payload = await response.json();
            const item = payload?.data?.[0];
            const value = Number(item?.value);
            if (!Number.isFinite(value) || !item?.value_classification) {
                throw new Error("Fear & Greed өгөгдлийн формат буруу байна.");
            }

            get("invest-fg-value").textContent = String(value);
            get("invest-fg-label").textContent = item.value_classification;
            get("invest-fg-updated").textContent = item.timestamp
                ? `Шинэчилсэн · ${formatDate(Number(item.timestamp) * 1000)}`
                : "";
            get("invest-gauge-needle").style.transform =
                `translateX(-50%) rotate(${(value / 100) * 180 - 90}deg)`;
            setLoadComplete("invest-fg-loading", "invest-fg-content");
        } catch (error) {
            setLoadError("invest-fg-loading", `Fear & Greed ачаалж чадсангүй: ${error.message}`);
        }
    }

    async function loadDominance() {
        try {
            const response = await fetch("https://api.coingecko.com/api/v3/global");
            if (!response.ok) throw new Error(`BTC dominance хүсэлт амжилтгүй (HTTP ${response.status}).`);
            const payload = await response.json();
            const percentages = payload?.data?.market_cap_percentage;
            const btc = Number(percentages?.btc);
            const eth = Number(percentages?.eth);
            if (!Number.isFinite(btc)) throw new Error("BTC dominance өгөгдөл олдсонгүй.");

            get("invest-dom-value").textContent = `${btc.toFixed(2)}%`;
            get("invest-dom-eth").textContent = Number.isFinite(eth) ? `${eth.toFixed(2)}%` : "—";
            get("invest-dom-others").textContent = `${Math.max(0, 100 - btc - (Number.isFinite(eth) ? eth : 0)).toFixed(2)}%`;
            get("invest-dom-ring").style.background =
                `conic-gradient(#c5a059 0 ${btc}%, #263140 ${btc}% 100%)`;
            setLoadComplete("invest-dom-loading", "invest-dom-content");
        } catch (error) {
            setLoadError("invest-dom-loading", `BTC dominance ачаалж чадсангүй: ${error.message}`);
        }
    }

    function tileColor(change) {
        const amount = Math.min(1, Math.abs(change) / 8);
        const base = change >= 0 ? [16, 185, 129] : [239, 68, 68];
        const alpha = .12 + amount * .5;
        return `rgba(${base.join(",")},${alpha})`;
    }

    async function loadHeatmap() {
        const loading = get("invest-heatmap-loading");
        try {
            const response = await fetch(
                "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=30&page=1&sparkline=false"
            );
            if (!response.ok) throw new Error(`Heatmap хүсэлт амжилтгүй (HTTP ${response.status}).`);
            const coins = await response.json();
            if (!Array.isArray(coins)) throw new Error("Heatmap өгөгдлийн формат буруу байна.");

            const heatmap = get("invest-heatmap");
            heatmap.replaceChildren();
            coins.forEach(coin => {
                const change = Number(coin.price_change_percentage_24h) || 0;
                const tile = document.createElement("div");
                tile.className = "invest-heatmap-tile";
                tile.style.backgroundColor = tileColor(change);
                tile.title = `${coin.name} · ${formatPercent(change)}`;

                const symbol = document.createElement("strong");
                symbol.textContent = String(coin.symbol || "").toUpperCase();
                const percent = document.createElement("span");
                percent.textContent = formatPercent(change);
                percent.style.color = change >= 0 ? "#7ce6b8" : "#ff9b9b";
                tile.append(symbol, percent);
                heatmap.appendChild(tile);
            });
            loading.hidden = true;
        } catch (error) {
            setLoadError("invest-heatmap-loading", `Heatmap ачаалж чадсангүй: ${error.message}`);
        }
    }

    window.addEventListener("btc-invest:candles", updateFromChart);
    loadFearGreed();
    loadDominance();
    loadHeatmap();
})();
