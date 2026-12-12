import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

process.env.SUPABASE_URL = 'https://supabase.example';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';

const { checkAlphaMembership } = await import('../lib/alpha-access.js');
const { default: alphaAccessHandler } = await import('../api/alpha-access.js');

let profile;
let authStatus;
let profileStatus;

beforeEach(() => {
  profile = {
    membership_type: 'alpha',
    membership_expires_at: new Date(Date.now() + 60_000).toISOString()
  };
  authStatus = 200;
  profileStatus = 200;
  globalThis.fetch = async input => {
    if (String(input).includes('/auth/v1/user')) {
      return new Response(JSON.stringify({ id: 'alpha-user' }), { status: authStatus });
    }
    return new Response(JSON.stringify(profile ? [profile] : []), { status: profileStatus });
  };
});

afterEach(() => {
  delete globalThis.fetch;
});

test('allows active Alpha membership', async () => {
  assert.deepEqual(await checkAlphaMembership('valid-access-token'), { status: 'allowed' });
});

test('denies non-Alpha, expired, and missing memberships', async () => {
  profile = { membership_type: 'beta', membership_expires_at: null };
  assert.deepEqual(await checkAlphaMembership('valid-access-token'), { status: 'denied' });

  profile = {
    membership_type: 'alpha',
    membership_expires_at: new Date(Date.now() - 60_000).toISOString()
  };
  assert.deepEqual(await checkAlphaMembership('valid-access-token'), { status: 'denied' });

  profile = null;
  assert.deepEqual(await checkAlphaMembership('valid-access-token'), { status: 'denied' });
});

test('rejects unauthorized Supabase sessions', async () => {
  authStatus = 401;
  assert.deepEqual(await checkAlphaMembership('expired-access-token'), {
    status: 'unauthenticated'
  });

  authStatus = 403;
  assert.deepEqual(await checkAlphaMembership('forbidden-access-token'), {
    status: 'unauthenticated'
  });
});

test('fails closed when the Supabase membership lookup is unavailable', async () => {
  profileStatus = 503;
  await assert.rejects(
    checkAlphaMembership('valid-access-token'),
    /Supabase membership lookup failed/
  );
});

test('sets an HttpOnly access cookie only after server-side Alpha verification', async () => {
  const headers = {};
  const res = {
    statusCode: null,
    setHeader(name, value) {
      headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    end() {
      return this;
    }
  };

  await alphaAccessHandler({
    method: 'POST',
    headers: {
      origin: 'https://mglsignal.com',
      host: 'mglsignal.com',
      authorization: 'Bearer valid-access-token'
    }
  }, res);

  assert.equal(res.statusCode, 204);
  assert.match(headers['Set-Cookie'], /HttpOnly/);
  assert.match(headers['Set-Cookie'], /Secure/);
  assert.match(headers['Set-Cookie'], /SameSite=Lax/);
});

test('does not set an access cookie for a non-Alpha user', async () => {
  profile = { membership_type: 'free', membership_expires_at: null };
  const headers = {};
  const res = {
    statusCode: null,
    setHeader(name, value) {
      headers[name] = value;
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

  await alphaAccessHandler({
    method: 'POST',
    headers: {
      origin: 'https://mglsignal.com',
      host: 'mglsignal.com',
      authorization: 'Bearer valid-access-token'
    }
  }, res);

  assert.equal(res.statusCode, 403);
  assert.match(headers['Set-Cookie'], /Max-Age=0/);
});

test('rejects cross-origin requests that try to create an access cookie', async () => {
  const headers = {};
  const res = {
    statusCode: null,
    setHeader(name, value) {
      headers[name] = value;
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

  await alphaAccessHandler({
    method: 'POST',
    headers: {
      origin: 'https://attacker.example',
      host: 'mglsignal.com',
      authorization: 'Bearer valid-access-token'
    }
  }, res);

  assert.equal(res.statusCode, 403);
  assert.equal(headers['Set-Cookie'], undefined);
});
