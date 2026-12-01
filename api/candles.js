export default async function handler(req, res) {
  const { market = "forex", symbol = "GOLD", interval = "M1" } = req.query;

  const vpsUrl = (process.env.CANDLE_VPS_URL || "").trim().replace(/\/+$/, "");
  const apiKey = (process.env.CANDLE_API_KEY || "").trim();

  if (!vpsUrl) {
    return res.status(500).json({ error: "CANDLE_VPS_URL is not configured" });
  }

  try {
    const upstreamUrl = `${vpsUrl}/api/history?market=${encodeURIComponent(
      market
    )}&symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}`;

    const upstream = await fetch(upstreamUrl, {
      cache: "no-store",
      headers: apiKey ? { "x-api-key": apiKey } : {},
    });

    const raw = await upstream.json();
    if (!upstream.ok || raw.error) {
      return res.status(upstream.status || 502).json({
        error: raw.error || "Failed to load upstream candles",
        candles: [],
        calculated: null,
      });
    }

    // Оролт лаа: [t, o, h, l, c, v, ask, bid, rsi, macd, signal]
    const processedCandles = Array.isArray(raw.candles)
      ? raw.candles.map((c) => {
          const [t, o, h, l, close, vol, ask, bid, rsi, macd, signal] = c;
          const customSpread =
            typeof ask === "number" && typeof bid === "number"
              ? Number((ask - bid).toFixed(5))
              : null;
          return [t, o, h, l, close, vol, customSpread, rsi, macd, signal];
        })
      : [];

    return res.status(200).json({
      symbol: raw.symbol || String(symbol).toUpperCase(),
      interval: String(raw.interval || interval).toUpperCase(),
      count: processedCandles.length,
      candles: processedCandles,
      calculated: raw.calculated || null,
    });
  } catch (err) {
    return res.status(502).json({
      error: "Upstream connection error",
      detail: String(err),
      candles: [],
      calculated: null,
    });
  }
}