import http from 'node:http';
import WebSocket from 'ws';
import { createClient } from '@supabase/supabase-js';

const apiKey = (process.env.TWELVEDATA_API_KEY || '').trim();
const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const workerApiKey = (process.env.GOLD_WORKER_API_KEY || '').trim();
const port = Number(process.env.GOLD_WORKER_PORT || 8787);
const symbol = 'XAU/USD';
const interval = '1min';
const maxCandles = 10000;
const restBatchSize = 5000;
const wsUrl = 'wss://ws.twelvedata.com/v1/quotes/price';

if (!apiKey) throw new Error('TWELVEDATA_API_KEY is required');
if (!supabaseUrl || !supabaseKey) throw new Error('Supabase environment variables are required');

const supabase = createClient(supabaseUrl, supabaseKey);
const clients = new Set();
let candles = new Map();
let socket = null;
let reconnectTimer = null;
let reconnectDelay = 1000;
let currentMinute = null;
let lastTickPrice = null;

function minuteStart(timestamp) {
  const milliseconds = typeof timestamp === 'number'
    ? (timestamp < 1000000000000 ? timestamp * 1000 : timestamp)
    : Date.now();
  return new Date(Math.floor(milliseconds / 60000) * 60000).toISOString();
}

function rowTime(row) {
  return new Date(row.open_time).getTime();
}

async function persistCandles(rows) {
  if (!rows.length) return;
  const uniqueRows = new Map();
  for (const row of rows) {
    const openTime = new Date(row.open_time).toISOString();
    uniqueRows.set(openTime, {
      ...row,
      open_time: openTime
    });
  }
  const deduplicatedRows = [...uniqueRows.values()];
  if (!deduplicatedRows.length) return;

  const { error } = await supabase
    .from('xau_m1_candles')
    .upsert(deduplicatedRows, { onConflict: 'symbol,interval,open_time' });
  if (error) {
    if (error.code === 'PGRST205') return;
    throw new Error(`Supabase candle upsert failed: ${error.message}`);
  }

  const sorted = await supabase
    .from('xau_m1_candles')
    .select('open_time')
    .eq('symbol', symbol)
    .eq('interval', interval)
    .order('open_time', { ascending: false })
    .range(maxCandles - 1, maxCandles - 1);
  if (!sorted.error && sorted.data?.[0]?.open_time) {
    await supabase
      .from('xau_m1_candles')
      .delete()
      .eq('symbol', symbol)
      .eq('interval', interval)
      .lt('open_time', sorted.data[0].open_time);
  }
}

async function fetchRestBatch(endDate) {
  const url = new URL('https://api.twelvedata.com/time_series');
  url.searchParams.set('symbol', symbol);
  url.searchParams.set('interval', interval);
  url.searchParams.set('outputsize', String(restBatchSize));
  url.searchParams.set('format', 'JSON');
  url.searchParams.set('dp', '5');
  url.searchParams.set('apikey', apiKey);
  if (endDate) url.searchParams.set('end_date', endDate);

  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  const payload = await response.json();
  if (!response.ok || payload.status === 'error') {
    throw new Error(payload.message || `Twelve Data history failed (${response.status})`);
  }
  if (!Array.isArray(payload.values)) return [];
  const parsed = payload.values.map((value) => ({
    ...value,
    parsedTime: new Date(`${value.datetime}Z`).getTime()
  })).filter((value) => Number.isFinite(value.parsedTime));

  if (!parsed.length) return [];

  const latestRestTime = Math.max(...parsed.map((value) => value.parsedTime));
  const nowTime = Date.now();
  const futureOffset = latestRestTime - nowTime;
  const normalizeOffset = futureOffset > 5 * 60000 && futureOffset < 24 * 3600000
    ? Math.round(futureOffset / 1800000) * 1800000
    : 0;

  return parsed.map((value) => ({
    symbol,
    interval,
    open_time: new Date(value.parsedTime - normalizeOffset).toISOString(),
    open: Number(value.open),
    high: Number(value.high),
    low: Number(value.low),
    close: Number(value.close),
    volume: Number(value.volume || 0),
    updated_at: new Date().toISOString()
  })).filter((row) =>
    new Date(row.open_time).getTime() <= nowTime + 60000 &&
    Number.isFinite(row.open) &&
    Number.isFinite(row.high) &&
    Number.isFinite(row.low) &&
    Number.isFinite(row.close)
  );
}

async function loadInitialHistory() {
  await loadCandlesFromDatabase();
  const cacheCutoff = Date.now() + 60000;
  const existing = [...candles.entries()].map(([openTime, candle]) => ({
    symbol,
    interval,
    open_time: openTime,
    open: candle[1],
    high: candle[2],
    low: candle[3],
    close: candle[4],
    volume: candle[5],
    updated_at: new Date().toISOString()
  })).filter((row) => new Date(row.open_time).getTime() <= cacheCutoff);

  try {
    const firstBatch = await fetchRestBatch();
    if (!firstBatch.length) throw new Error('Twelve Data returned no XAU/USD candles');

    const secondBatch = await fetchRestBatch(firstBatch[firstBatch.length - 1].open_time);
    const restRows = [...secondBatch, ...firstBatch];
    const unique = new Map([
      ...existing.map((row) => [row.open_time, row]),
      ...restRows.map((row) => [row.open_time, row])
    ]);
    const latest = [...unique.values()].sort((a, b) => rowTime(a) - rowTime(b)).slice(-maxCandles);
    await persistCandles(latest);
  } catch (error) {
    if (candles.size === 0) throw error;
    console.error(`Twelve Data history refresh failed; using cache: ${error.message}`);
  }

  await loadCandlesFromDatabase();
  console.log(`Twelve Data history ready: ${candles.size} M1 candles`);
}

async function loadCandlesFromDatabase() {
  const pageSize = 1000;
  const rows = [];

  for (let start = 0; start < maxCandles; start += pageSize) {
    const { data, error } = await supabase
      .from('xau_m1_candles')
      .select('open_time,open,high,low,close,volume')
      .eq('symbol', symbol)
      .eq('interval', interval)
      .order('open_time', { ascending: true })
      .range(start, start + pageSize - 1);
    if (error) {
      if (error.code === 'PGRST205') {
        candles = new Map();
        return;
      }
      throw new Error(`Supabase history load failed: ${error.message}`);
    }
    if (!data?.length) break;
    rows.push(...data);
    if (data.length < pageSize) break;
  }

  const cutoff = Date.now() + 60000;
  candles = new Map(rows
    .filter((row) => new Date(row.open_time).getTime() <= cutoff)
    .map((row) => [
      row.open_time,
      [new Date(row.open_time).getTime(), Number(row.open), Number(row.high), Number(row.low), Number(row.close), Number(row.volume || 0)]
    ]));
}

function history(limit = maxCandles) {
  return [...candles.values()]
    .sort((a, b) => a[0] - b[0])
    .slice(-Math.min(maxCandles, Math.max(1, limit)));
}

function broadcast(payload) {
  const message = `data: ${JSON.stringify(payload)}\n\n`;
  for (const response of clients) response.write(message);
}

async function applyTick(price, timestamp) {
  if (!Number.isFinite(price)) return;
  const openTime = minuteStart(timestamp);
  if (new Date(openTime).getTime() > Date.now() + 60000) return;
  let candle = candles.get(openTime);

  if (!candle) {
    const open = lastTickPrice && Number.isFinite(lastTickPrice) ? lastTickPrice : price;
    candle = [new Date(openTime).getTime(), open, price, price, price, 0];
    candles.set(openTime, candle);
  } else {
    candle[2] = Math.max(candle[2], price);
    candle[3] = Math.min(candle[3], price);
    candle[4] = price;
  }

  if (candles.size > maxCandles) {
    const oldest = [...candles.keys()].slice(0, candles.size - maxCandles);
    oldest.forEach((key) => candles.delete(key));
  }

  const row = {
    symbol,
    interval,
    open_time: openTime,
    open: candle[1],
    high: candle[2],
    low: candle[3],
    close: candle[4],
    volume: candle[5],
    updated_at: new Date().toISOString()
  };
  await persistCandles([row]);
  lastTickPrice = price;
  currentMinute = openTime;
  broadcast({ type: 'tick', symbol, interval, candle });
}

function connectWebSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.close();
  }
  socket = new WebSocket(`${wsUrl}?apikey=${encodeURIComponent(apiKey)}`);

  socket.on('open', () => {
    reconnectDelay = 1000;
    socket.send(JSON.stringify({
      action: 'subscribe',
      params: { symbols: symbol }
    }));
    broadcast({ type: 'status', connected: true, symbol });
  });

  socket.on('message', (raw) => {
    try {
      const message = JSON.parse(raw.toString());
      if (message.event === 'heartbeat') return;
      if (Array.isArray(message)) {
        for (const item of message) processTickMessage(item);
      } else {
        processTickMessage(message);
      }
    } catch (error) {
      console.error('Twelve Data WebSocket message error:', error.message);
    }
  });

  socket.on('close', () => {
    broadcast({ type: 'status', connected: false, symbol });
    reconnectTimer = setTimeout(connectWebSocket, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 30000);
  });

  socket.on('error', (error) => {
    console.error('Twelve Data WebSocket error:', error.message);
  });
}

function processTickMessage(message) {
  const matchesSymbol = !message.symbol || message.symbol === symbol;
  if (!matchesSymbol) return;
  const price = Number(message.price);
  const timestamp = Number(message.timestamp);
  if (!Number.isFinite(price)) return;
  applyTick(price, Number.isFinite(timestamp) ? timestamp : Date.now()).catch((error) => {
    console.error('Tick persistence error:', error.message);
  });
}

function authorized(req) {
  if (!workerApiKey) return true;
  return req.headers['x-api-key'] === workerApiKey;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (!authorized(req)) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorized' }));
    return;
  }

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      ok: true,
      symbol,
      interval,
      candles: candles.size,
      websocket: socket?.readyState === WebSocket.OPEN,
      currentMinute
    }));
    return;
  }

  if (url.pathname === '/api/history') {
    const limit = Math.min(maxCandles, Math.max(1, Number(url.searchParams.get('limit')) || 3000));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ symbol, interval, count: history(limit).length, candles: history(limit) }));
    return;
  }

  if (url.pathname === '/api/latest') {
    const latest = history(1)[0] || null;
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ symbol, interval, candle: latest }));
    return;
  }

  if (url.pathname === '/stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive'
    });
    res.write(`data: ${JSON.stringify({ type: 'snapshot', symbol, interval, candles: history() })}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

await loadInitialHistory();
connectWebSocket();
server.listen(port, '0.0.0.0', () => {
  console.log(`XAU/USD worker listening on port ${port}`);
});
