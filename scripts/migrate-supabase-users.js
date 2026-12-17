import fs from 'node:fs';
import { createClerkClient } from '@clerk/backend';

const inputPath = process.argv[2];
if (!inputPath) {
  throw new Error('Usage: npm run migrate:supabase-users -- <users.json>');
}
if (!process.env.CLERK_SECRET_KEY) {
  throw new Error('CLERK_SECRET_KEY is required');
}

const users = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
if (!Array.isArray(users)) {
  throw new Error('Input must be a JSON array');
}

const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
let created = 0;
let skipped = 0;
let updated = 0;

for (const user of users) {
  if (!user.email || !user.external_id) {
    skipped++;
    continue;
  }

  try {
    const rawUsername = typeof user.username === 'string'
      ? user.username.trim().replace(/[^A-Za-z0-9_-]/g, '')
      : '';
    const username = /\D/.test(rawUsername) ? rawUsername : '';
    const existing = await clerk.users.getUserList({
      externalId: [user.external_id],
      limit: 1
    });
    const existingUser = existing.data?.[0];

    if (existingUser) {
      await clerk.users.updateUser(existingUser.id, {
        passwordDigest: user.password_digest,
        passwordHasher: 'bcrypt',
        skipPasswordChecks: true
      });
      await clerk.users.updateUserMetadata(existingUser.id, {
        publicMetadata: {
          membership_type: user.membership_type || 'free',
          membership_expires_at: user.membership_expires_at || null
        }
      });
      updated++;
      continue;
    }

    const emailMatches = await clerk.users.getUserList({
      emailAddress: [user.email],
      limit: 1
    });
    const emailUser = emailMatches.data?.[0];
    if (emailUser) {
      await clerk.users.updateUser(emailUser.id, {
        externalId: user.external_id,
        passwordDigest: user.password_digest,
        passwordHasher: 'bcrypt',
        skipPasswordChecks: true
      });
      await clerk.users.updateUserMetadata(emailUser.id, {
        publicMetadata: {
          membership_type: user.membership_type || 'free',
          membership_expires_at: user.membership_expires_at || null
        }
      });
      updated++;
      continue;
    }

    try {
      await clerk.users.createUser({
        externalId: user.external_id,
        emailAddress: [user.email],
        passwordDigest: user.password_digest,
        passwordHasher: 'bcrypt',
        publicMetadata: {
          membership_type: user.membership_type || 'free',
          membership_expires_at: user.membership_expires_at || null
        }
      });
      created++;
    } catch (digestError) {
      if (digestError?.status !== 422) throw digestError;
      await clerk.users.createUser({
        externalId: user.external_id,
        emailAddress: [user.email],
        skipPasswordRequirement: true,
        publicMetadata: {
          membership_type: user.membership_type || 'free',
          membership_expires_at: user.membership_expires_at || null
        }
      });
      created++;
    }
  } catch (error) {
    if (error?.status === 409 || error?.status === 422) {
      const details = error.errors?.map((item) => `${item.code}:${item.meta?.paramName || 'none'}`).join(',') ||
        `HTTP_${error?.status || 'unknown'}`;
      console.error(`Skipped one user: ${details}`);
      skipped++;
      continue;
    }
    throw error;
  }
}

console.log(`Migration complete: ${created} created, ${updated} updated, ${skipped} skipped.`);
