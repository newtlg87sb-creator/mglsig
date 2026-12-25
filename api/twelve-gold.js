export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const workerUrl = (process.env.GOLD_WORKER_URL || '').trim().replace(/\/+$/, '');
  if (!workerUrl) {
    return res.status(503).json({
      error: 'Gold worker is not configured',
      candles: []
    });
  }

  const limit = Math.min(10000, Math.max(1, Number(req.query.limit) || 3000));
  const action = req.query.action === 'latest' ? 'latest' : 'history';
  const upstreamUrl = new URL(`${workerUrl}/api/${action}`);
  upstreamUrl.searchParams.set('symbol', 'XAU/USD');
  upstreamUrl.searchParams.set('interval', '1min');
  upstreamUrl.searchParams.set('limit', String(limit));

  try {
    const response = await fetch(upstreamUrl, {
      cache: 'no-store',
      headers: process.env.GOLD_WORKER_API_KEY
        ? { 'x-api-key': process.env.GOLD_WORKER_API_KEY }
        : {},
      signal: AbortSignal.timeout(10000)
    });
    const payload = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: payload?.error || 'Failed to load Gold data',
        candles: []
      });
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(payload);
  } catch (error) {
    return res.status(502).json({
      error: 'Gold worker connection error',
      candles: []
    });
  }
}
