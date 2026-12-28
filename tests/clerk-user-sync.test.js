import assert from 'node:assert/strict';
import test from 'node:test';
import { toSupabaseClerkProfile } from '../lib/clerk-user-sync.js';

test('maps Clerk identity and verified contact details to the Supabase profile mirror', () => {
  const now = new Date('2026-12-28T12:00:00.000Z');
  const profile = toSupabaseClerkProfile({
    id: 'user_123',
    external_id: 'supabase-user-123',
    primary_email_address_id: 'email_1',
    email_addresses: [
      { id: 'email_1', email_address: 'person@example.com', verification: { status: 'verified' } }
    ],
    primary_phone_number_id: 'phone_1',
    phone_numbers: [{ id: 'phone_1', phone_number: '+97699112233' }],
    username: 'person',
    first_name: 'Test',
    last_name: 'User',
    image_url: 'https://example.com/avatar.png',
    public_metadata: { membership_type: 'delta' },
    unsafe_metadata: { locale: 'mn' },
    private_metadata: { internal_secret: 'must not be copied' },
    banned: false,
    locked: true,
    created_at: 1798461000000,
    updated_at: 1798462000000,
    last_sign_in_at: 1798462500000
  }, { now });

  assert.equal(profile.clerk_user_id, 'user_123');
  assert.equal(profile.external_id, 'supabase-user-123');
  assert.equal(profile.email, 'person@example.com');
  assert.equal(profile.email_verified, true);
  assert.equal(profile.username, 'person');
  assert.equal(profile.locked, true);
  assert.equal(profile.clerk_created_at, new Date(1798461000000).toISOString());
  assert.equal(profile.synced_at, now.toISOString());
  assert.deepEqual(profile.public_metadata, { membership_type: 'delta' });
  assert.deepEqual(profile.unsafe_metadata, { locale: 'mn' });
  assert.equal(Object.hasOwn(profile, 'private_metadata'), false);
});

test('rejects webhook user data without a Clerk user ID', () => {
  assert.throws(() => toSupabaseClerkProfile({ email_addresses: [] }), {
    name: 'TypeError',
    message: 'A Clerk user ID is required'
  });
});
