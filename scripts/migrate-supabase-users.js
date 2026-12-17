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
    await clerk.users.createUser({
      externalId: user.external_id,
      emailAddress: [user.email],
      username: username || undefined,
      skipPasswordRequirement: true,
      skipPasswordChecks: true,
      skipLegalChecks: true,
      publicMetadata: {
        membership_type: user.membership_type || 'free',
        membership_expires_at: user.membership_expires_at || null
      }
    });
    created++;
  } catch (error) {
    if (error?.status === 409 || error?.status === 422) {
      skipped++;
      continue;
    }
    throw error;
  }
}

console.log(`Migration complete: ${created} created, ${skipped} skipped.`);
