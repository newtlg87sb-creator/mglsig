import { createClerkClient, verifyToken } from '@clerk/backend';
import { calculateVanguardPositions } from '../lib/vanguard-signal.js';

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const clerkSecretKey = process.env.CLERK_SECRET_KEY;
const goldWorkerUrl = (process.env.GOLD_WORKER_URL || '').trim().replace(/\/+$/, '');
const goldWorkerApiKey = (process.env.GOLD_WORKER_API_KEY || '').trim();

function bearer(req) {
  const authorization = req.headers.authorization || '';
  return authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
}

function hasActiveVanguardPlan(profile) {
  const types = new Set([
    String(profile?.membership_type || '').toLowerCase(),
    ...(Array.isArray(profile?.membership_types)
      ? profile.membership_types.map(value => String(value).toLowerCase())
      : [])
  ]);
  const expirations = profile?.plan_expires_at && typeof profile.plan_expires_at === 'object'
    ? profile.plan_expires_at
    : {};
  const now = Date.now();
  return ['alpha', 'delta', 'epsilon'].some(plan => {
    if (!types.has(plan)) return false;
    const expiration = expirations[plan]
      ? Date.parse(expirations[plan])
      : profile?.membership_expires_at
        ? Date.parse(profile.membership_expires_at)
        : null;
    return expiration === null || (Number.isFinite(expiration) && expiration > now);
  });
}

async function hasVanguardMembership(accessToken) {
  if (!clerkSecretKey) throw new Error('Clerk configuration is missing');
  let payload;
  try {
    payload = await verifyToken(accessToken, { secretKey: clerkSecretKey });
  } catch {
    return false;
  }

  const clerk = createClerkClient({ secretKey: clerkSecretKey });
  let user = null;
  try {
    user = await clerk.users.getUser(payload.sub);
  } catch {
    return false;
  }

  if (hasActiveVanguardPlan(user.publicMetadata)) return true;
  if (!supabaseUrl || !supabaseApiKey) return false;

  const profileIds = [...new Set([user.externalId, payload.sub].filter(Boolean))];
  for (const profileId of profileIds) {
    const profileUrl = new URL(`${supabaseUrl}/rest/v1/User%20control`);
    profileUrl.search = new URLSearchParams({
      select: 'membership_type,membership_expires_at,membership_types,plan_expires_at',
      id: `eq.${profileId}`
    });
    const response = await fetch(profileUrl, {
      headers: { apikey: supabaseApiKey, Authorization: `Bearer ${supabaseApiKey}` },
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error(`Membership lookup failed (${response.status})`);
    const rows = await response.json();
    if (Array.isArray(rows) && rows[0]) return hasActiveVanguardPlan(rows[0]);
  }
  return false;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const accessToken = bearer(req);
  if (!accessToken) return res.status(401).json({ error: 'Sign in required' });
  try {
    if (!(await hasVanguardMembership(accessToken))) {
      return res.status(403).json({ error: 'Vanguard membership required' });
    }
  } catch (error) {
    console.error('[VANGUARD SIGNAL] membership check failed:', error.message);
    return res.status(503).json({ error: 'Unable to verify Vanguard membership' });
  }

  const input = req.method === 'POST' && req.body && typeof req.body === 'object'
    ? req.body
    : req.query;
  const market = String(input.market || 'futures').toLowerCase();
  const symbol = String(input.symbol || 'BTCUSDT').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const interval = String(input.interval || '1m');
  const allowedIntervals = new Set(['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '12h', '1d', '1w', '1M']);
  if (!['spot', 'futures', 'gold'].includes(market)
    || !/^[A-Z0-9]{2,20}$/.test(symbol)
    || !allowedIntervals.has(interval)) {
    return res.status(400).json({ error: 'Invalid market or symbol' });
  }

  if (req.method === 'POST') {
    const sourceCandles = input.candles;
    if (!Array.isArray(sourceCandles) || sourceCandles.length < 35 || sourceCandles.length > 3000) {
      return res.status(400).json({ error: 'At least 35 and at most 3000 candles are required' });
    }
    const klines = [];
    let previousTimestamp = -Infinity;
    for (const row of sourceCandles) {
      if (!Array.isArray(row) || row.length < 6) {
        return res.status(400).json({ error: 'Invalid candle data' });
      }
      const candle = row.slice(0, 6).map(Number);
      const [timestamp, open, high, low, close, volume] = candle;
      if (!candle.every(Number.isFinite)
        || timestamp <= previousTimestamp
        || open <= 0
        || high < Math.max(open, close)
        || low > Math.min(open, close)
        || low <= 0
        || volume < 0) {
        return res.status(400).json({ error: 'Invalid candle data' });
      }
      previousTimestamp = timestamp;
      klines.push(candle);
    }

    return res.status(200).json({
      market,
      symbol: market === 'gold' ? 'XAUUSD' : symbol,
      interval: market === 'gold' ? '1m' : interval,
      positions: calculateVanguardPositions(klines)
    });
  }

  try {
    if (market === 'gold') {
      if (!goldWorkerUrl) {
        return res.status(503).json({ error: 'Gold market data is not configured' });
      }
      const goldUrl = new URL(`${goldWorkerUrl}/api/history`);
      goldUrl.search = new URLSearchParams({
        symbol: 'XAU/USD',
        interval: '1min',
        limit: '1000'
      }).toString();
      const goldResponse = await fetch(goldUrl, {
        headers: goldWorkerApiKey ? { 'x-api-key': goldWorkerApiKey } : {},
        signal: AbortSignal.timeout(10000),
        cache: 'no-store'
      });
      const goldPayload = await goldResponse.json();
      if (!goldResponse.ok || !Array.isArray(goldPayload.candles)) {
        console.error('[VANGUARD SIGNAL] Gold worker candles failed:', {
          status: goldResponse.status,
          error: goldPayload?.error
        });
        return res.status(502).json({
          error: goldPayload?.error || 'Gold market candle service unavailable'
        });
      }
      const klines = goldPayload.candles.map(row => [
        Number(row[0]), Number(row[1]), Number(row[2]), Number(row[3]),
        Number(row[4]), Number(row[5])
      ]).filter(candle => candle.every(Number.isFinite));
      return res.status(200).json({
        market,
        symbol: 'XAUUSD',
        interval: '1m',
        candles: klines,
        positions: calculateVanguardPositions(klines)
      });
    }

    const host = market === 'futures'
      ? 'https://fapi.binance.com'
      : 'https://api.binance.com';
    const path = market === 'futures' ? '/fapi/v1/klines' : '/api/v3/klines';
    const url = new URL(path, host);
    url.search = new URLSearchParams({ symbol, interval, limit: '1000' }).toString();
    const response = await fetch(url, {
      signal: AbortSignal.timeout(10000),
      cache: 'no-store'
    });
    const rows = await response.json();
    if (!response.ok || !Array.isArray(rows)) {
      console.error('[VANGUARD SIGNAL] Binance candles failed:', {
        market,
        symbol,
        status: response.status,
        response: Array.isArray(rows) ? undefined : rows
      });
      return res.status(502).json({ error: 'Market candle service unavailable' });
    }

    const klines = rows.map(row => [
      Number(row[0]), Number(row[1]), Number(row[2]), Number(row[3]),
      Number(row[4]), Number(row[5])
    ]).filter(candle => candle.every(Number.isFinite));
    return res.status(200).json({
      market,
      symbol,
      interval,
      candles: klines,
      positions: calculateVanguardPositions(klines)
    });
  } catch (error) {
    console.error('[VANGUARD SIGNAL] candle request failed:', error.message);
    return res.status(502).json({ error: 'Unable to load Vanguard signal' });
  }
}
