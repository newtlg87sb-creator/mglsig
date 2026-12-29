import { getSupabaseBearerToken, getSupabaseUser } from '../lib/supabase-auth.js';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (process.env.SUPABASE_URL || '')
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })
  : null;
const goldWorkerUrl = (process.env.GOLD_WORKER_URL || '').trim().replace(/\/+$/, '');
const goldWorkerApiKey = (process.env.GOLD_WORKER_API_KEY || '').trim();

function calculateMacdSeries(klines, fast = 12, slow = 26, signalPeriod = 9) {
  const closes = klines.map(candle => Number(candle[4]));
  const ema = (values, span) => {
    const alpha = 2 / (span + 1);
    const result = [];
    let previous = Number(values[0]);
    result.push(previous);
    for (let index = 1; index < values.length; index += 1) {
      previous = alpha * Number(values[index]) + (1 - alpha) * previous;
      result.push(previous);
    }
    return result;
  };
  const fastEma = ema(closes, fast);
  const slowEma = ema(closes, slow);
  const macd = fastEma.map((value, index) => value - slowEma[index]);
  const macdSignal = ema(macd, signalPeriod);
  return { macd, macdSignal, histogram: macd.map((value, index) => value - macdSignal[index]) };
}

export function calculateVanguardPositions(klines) {
  if (!Array.isArray(klines) || klines.length < 35) {
    return [];
  }

  const { macd } = calculateMacdSeries(klines);
  const offset = klines.length - macd.length;
  const positions = [];
  let activePeak = null;
  let activeTrough = null;
  let completedTrough = null;
  let previousTrough = null;
  let completedPeak = null;
  let previousPeak = null;

  for (let index = 1; index < macd.length - 1; index += 1) {
    const value = macd[index];
    const previous = macd[index - 1];
    const candleIndex = index + offset;
    const openPrice = Number(klines[candleIndex]?.[1]);
    if (!Number.isFinite(openPrice)) continue;

    if (previous >= 0 && value < 0) {
      for (const openPosition of positions) {
        if (openPosition.side === 'long' && !openPosition.closed) {
          openPosition.phaseEndIndex = candleIndex - 1;
          openPosition.tpLevelEndIndices = openPosition.tpLevelEndIndices.map(endIndex =>
            Number.isFinite(endIndex) ? endIndex : candleIndex - 1
          );
        }
      }
      if (activePeak) {
        previousPeak = completedPeak;
        completedPeak = activePeak;

        if (completedPeak.maxPrice > (previousPeak?.maxPrice ?? -Infinity)) {
          const entryIndex = completedPeak.startIndex;
          for (const openPosition of positions) {
            if (
              openPosition.side !== 'long' ||
              openPosition.closed ||
              openPosition.entryIndex > completedPeak.peakIndex
            ) continue;
            const highest = openPosition.tpLevels.at(-1);
            if (!highest || completedPeak.maxPrice > highest) {
              openPosition.tpLevels.push(completedPeak.maxPrice);
              openPosition.tpLevelIndices.push(completedPeak.peakIndex);
              openPosition.tpLevelEndIndices.push(null);
              openPosition.endIndex = candleIndex;
            }
          }
          positions.push({
            side: 'long',
            timestamp: Number(klines[entryIndex]?.[0]),
            entryIndex,
            entry: Number(klines[entryIndex]?.[1]),
            stopLoss: completedTrough?.minPrice > 0 ? completedTrough.minPrice : null,
            tpLevels: [completedPeak.maxPrice],
            tpLevelIndices: [completedPeak.peakIndex],
            tpLevelEndIndices: [null],
            endIndex: candleIndex,
            phaseEndIndex: candleIndex,
            closed: false
          });
        }
      }
      activePeak = null;
      activeTrough = {
        startIndex: candleIndex,
        troughIndex: candleIndex,
        minPrice: openPrice,
        macdValue: value
      };
    } else if (previous <= 0 && value > 0) {
      for (const openPosition of positions) {
        if (openPosition.side === 'short' && !openPosition.closed) {
          openPosition.phaseEndIndex = candleIndex - 1;
          openPosition.tpLevelEndIndices = openPosition.tpLevelEndIndices.map(endIndex =>
            Number.isFinite(endIndex) ? endIndex : candleIndex - 1
          );
        }
      }
      if (activeTrough) {
        previousTrough = completedTrough;
        completedTrough = activeTrough;

        if (completedTrough.minPrice < (previousTrough?.minPrice ?? Infinity)) {
          for (const openPosition of positions) {
            if (
              openPosition.side !== 'short' ||
              openPosition.closed ||
              openPosition.entryIndex > completedTrough.troughIndex
            ) continue;
            const lowest = openPosition.tpLevels.at(-1);
            if (!lowest || completedTrough.minPrice < lowest) {
              openPosition.tpLevels.push(completedTrough.minPrice);
              openPosition.tpLevelIndices.push(completedTrough.troughIndex);
              openPosition.tpLevelEndIndices.push(null);
              openPosition.endIndex = candleIndex;
            }
          }

          const entryIndex = completedTrough.startIndex;
          positions.push({
            side: 'short',
            timestamp: Number(klines[entryIndex]?.[0]),
            entryIndex,
            entry: Number(klines[entryIndex]?.[1]),
            stopLoss: completedPeak?.maxPrice > 0 ? completedPeak.maxPrice : null,
            tpLevels: [completedTrough.minPrice],
            tpLevelIndices: [completedTrough.troughIndex],
            tpLevelEndIndices: [null],
            endIndex: candleIndex,
            phaseEndIndex: candleIndex,
            closed: false
          });
        }
      }
      activeTrough = null;
      activePeak = { startIndex: candleIndex, peakIndex: candleIndex, maxPrice: openPrice, macdValue: value };
    } else if (value > 0) {
      for (const openPosition of positions) {
        if (openPosition.side === 'long' && !openPosition.closed) {
          openPosition.phaseEndIndex = candleIndex;
          openPosition.tpLevelEndIndices = openPosition.tpLevelEndIndices.map(endIndex =>
            Number.isFinite(endIndex) ? endIndex : candleIndex
          );
        }
      }
      if (!activePeak) {
        activePeak = { startIndex: candleIndex, peakIndex: candleIndex, maxPrice: openPrice, macdValue: value };
      } else {
        activePeak.maxPrice = Math.max(activePeak.maxPrice, openPrice);
        if (value > activePeak.macdValue) {
          activePeak.peakIndex = candleIndex;
          activePeak.macdValue = value;
        }
      }
    } else if (value < 0) {
      for (const openPosition of positions) {
        if (openPosition.side === 'short' && !openPosition.closed) {
          openPosition.phaseEndIndex = candleIndex;
          openPosition.tpLevelEndIndices = openPosition.tpLevelEndIndices.map(endIndex =>
            Number.isFinite(endIndex) ? endIndex : candleIndex
          );
        }
      }
      if (!activeTrough) {
        activeTrough = {
          startIndex: candleIndex,
          troughIndex: candleIndex,
          minPrice: openPrice,
          macdValue: value
        };
      } else {
        activeTrough.minPrice = Math.min(activeTrough.minPrice, openPrice);
        if (value < activeTrough.macdValue) {
          activeTrough.troughIndex = candleIndex;
          activeTrough.macdValue = value;
        }
      }
    }
  }

  for (const position of positions) {
    for (let index = position.entryIndex + 1; index < klines.length; index += 1) {
      const openPrice = Number(klines[index]?.[1]);
      const stopLossHit = position.side === 'short'
        ? openPrice > position.stopLoss
        : openPrice < position.stopLoss;
      if (Number.isFinite(openPrice) && position.stopLoss && stopLossHit) {
        position.closed = true;
        position.closedIndex = index;
        position.closedAt = openPrice;
        position.endIndex = Math.min(position.endIndex, index);
        position.phaseEndIndex = index;
        position.tpLevelEndIndices = position.tpLevelEndIndices.map(endIndex =>
          Number.isFinite(endIndex) ? Math.min(endIndex, index) : index
        );
        const reached = position.tpLevelIndices
          .map((levelIndex, levelArrayIndex) => ({
            levelIndex,
            levelArrayIndex,
          }))
          .filter(({ levelIndex }) => levelIndex <= index);
        position.tpLevels = reached.map(({ levelArrayIndex }) =>
          position.tpLevels[levelArrayIndex]
        );
        position.tpLevelIndices = reached.map(({ levelIndex }) => levelIndex);
        position.tpLevelEndIndices = reached.map(({ levelArrayIndex }) =>
          position.tpLevelEndIndices[levelArrayIndex]
        );
        break;
      }
    }
  }

  return positions.map(position => ({
    timestamp: position.timestamp,
    side: position.side,
    entryTime: Number(klines[position.entryIndex]?.[0]),
    entryIndex: position.entryIndex,
    entry: position.entry,
    stopLoss: position.stopLoss,
    tpLevels: position.tpLevels,
    tpLevelIndices: position.tpLevelIndices,
    tpLevelEndIndices: position.tpLevelEndIndices,
    phaseEndIndex: position.phaseEndIndex,
    endTime: Number(klines[position.endIndex]?.[0]),
    endIndex: position.endIndex,
    closed: position.closed,
    closedIndex: position.closedIndex ?? null,
    closedAt: position.closedAt ?? null
  }));
}

function normalizeSourceCandles(sourceCandles) {
  if (!Array.isArray(sourceCandles) || sourceCandles.length < 35 || sourceCandles.length > 3000) {
    return { error: 'At least 35 and at most 3000 candles are required' };
  }

  const candles = [];
  let previousTimestamp = -Infinity;
  for (const row of sourceCandles) {
    if (!Array.isArray(row) || row.length < 6) {
      return { error: 'Invalid candle data' };
    }
    const candle = row.slice(0, 6).map(Number);
    const [timestamp, open, high, low, close, volume] = candle;
    if (!candle.every(Number.isFinite)
      || timestamp <= previousTimestamp
      || open <= 0
      || high <= 0
      || low <= 0
      || close <= 0
      || volume < 0) {
      return { error: 'Invalid candle data' };
    }
    candle[2] = Math.max(high, open, close);
    candle[3] = Math.min(low, open, close);
    previousTimestamp = timestamp;
    candles.push(candle);
  }

  return { candles };
}

function bearer(req) {
  const authorization = req.headers.authorization || '';
  return authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
}

export function hasActiveVanguardPlan(profile) {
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
  if (!supabase) throw new Error('Supabase configuration is missing');
  const user = await getSupabaseUser(accessToken);
  if (!user) {
    return false;
  }
  const { data: rows, error } = await supabase
    .from('User control')
    .select('membership_type,membership_expires_at,membership_types,plan_expires_at')
    .eq('id', user.id)
    .limit(1);
  if (error) throw new Error(`Membership lookup failed: ${error.message}`);
  return Array.isArray(rows) && rows[0] ? hasActiveVanguardPlan(rows[0]) : false;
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
    const normalized = normalizeSourceCandles(input.candles);
    if (normalized.error) return res.status(400).json({ error: normalized.error });
    const { candles: klines } = normalized;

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
