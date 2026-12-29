import assert from 'node:assert/strict';
import test from 'node:test';
import { isLikelySupabaseAccessToken } from '../lib/supabase-auth.js';

function jwt(header, payload) {
  return [
    Buffer.from(JSON.stringify(header)).toString('base64url'),
    Buffer.from(JSON.stringify(payload)).toString('base64url'),
    'test-signature'
  ].join('.');
}

test('rejects a Clerk RS256 token as a Supabase session', () => {
  const clerkToken = jwt(
    { alg: 'RS256', typ: 'JWT' },
    { iss: 'https://example.clerk.accounts.dev', aud: 'authenticated', sub: 'clerk_user' }
  );
  assert.equal(isLikelySupabaseAccessToken(clerkToken), false);
});

test('accepts a Supabase session token', () => {
  const supabaseToken = jwt(
    { alg: 'HS256', typ: 'JWT' },
    {
      iss: 'https://bsdkbxyjwjljximdxdst.supabase.co/auth/v1',
      aud: 'authenticated',
      sub: 'supabase_user'
    }
  );
  assert.equal(isLikelySupabaseAccessToken(supabaseToken), true);
});
