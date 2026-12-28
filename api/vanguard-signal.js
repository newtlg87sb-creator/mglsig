import { createClerkClient, verifyToken } from '@clerk/backend';
import { calculateVanguardPositions } from '../lib/vanguard-signal.js';

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const clerkSecretKey = process.env.CLERK_SECRET_KEY;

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
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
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

  const market = String(req.query.market || 'futures').toLowerCase();
  const symbol = String(req.query.symbol || 'BTCUSDT').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const interval = String(req.query.interval || '1m');
  const allowedIntervals = new Set(['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '12h', '1d', '1w', '1M']);
  if (!['spot', 'futures'].includes(market)
    || !/^[A-Z0-9]{2,20}$/.test(symbol)
    || !allowedIntervals.has(interval)) {
    return res.status(400).json({ error: 'Invalid market or symbol' });
  }

  try {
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
