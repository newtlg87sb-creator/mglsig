import assert from 'node:assert/strict';
import test from 'node:test';

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test('routes Twelve Gold requests through the shared news function', async () => {
  const previousWorkerUrl = process.env.GOLD_WORKER_URL;
  const previousApiKey = process.env.GOLD_WORKER_API_KEY;
  const previousFetch = globalThis.fetch;
  let requestedUrl;
  let requestHeaders;

  process.env.GOLD_WORKER_URL = 'https://gold.example.com/';
  process.env.GOLD_WORKER_API_KEY = 'test-api-key';
  globalThis.fetch = async (url, options) => {
    requestedUrl = new URL(url);
    requestHeaders = options.headers;
    return {
      ok: true,
      status: 200,
      json: async () => ({ candle: [1, 2, 3] })
    };
  };

  try {
    const { default: handler } = await import(`../api/news.js?route-test=${Date.now()}`);
    const response = createResponse();
    await handler({
      method: 'GET',
      query: { endpoint: 'twelve-gold', action: 'latest', limit: '1' }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, { candle: [1, 2, 3] });
    assert.equal(requestedUrl.pathname, '/api/latest');
    assert.equal(requestedUrl.searchParams.get('symbol'), 'XAU/USD');
    assert.equal(requestedUrl.searchParams.get('interval'), '1min');
    assert.equal(requestedUrl.searchParams.get('limit'), '1');
    assert.equal(requestHeaders['x-api-key'], 'test-api-key');
  } finally {
    if (previousWorkerUrl === undefined) delete process.env.GOLD_WORKER_URL;
    else process.env.GOLD_WORKER_URL = previousWorkerUrl;
    if (previousApiKey === undefined) delete process.env.GOLD_WORKER_API_KEY;
    else process.env.GOLD_WORKER_API_KEY = previousApiKey;
    globalThis.fetch = previousFetch;
  }
});
