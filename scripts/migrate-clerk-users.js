import fs from 'node:fs';
import crypto from 'node:crypto';

function loadLocalEnv() {
  for (const envPath of ['.env.local', '.env', '../NEW/.env.local', '../NEW/.env']) {
    if (!fs.existsSync(envPath)) continue;
    for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const separator = line.indexOf('=');
      if (separator < 1) continue;
      const key = line.slice(0, separator).trim();
      if (!process.env[key]) {
        process.env[key] = line.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      }
    }
  }
}

loadLocalEnv();
import { createClient } from '@supabase/supabase-js';

const applyChanges = process.argv.includes('--apply');
const sendResetEmails = process.argv.includes('--send-reset');
const clerkSecretKey = process.env.CLERK_SECRET_KEY || '';
const supabaseUrl = (process.env.SUPABASE_URL || '')
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAnonKey =
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  '';
const siteUrl = (process.env.SITE_URL || 'https://mglsignal.com').replace(/\/+$/, '');

if (!clerkSecretKey) throw new Error('CLERK_SECRET_KEY is required');
if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});
const publicSupabase = sendResetEmails && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

function randomPassword() {
  return `MGL-${crypto.randomUUID().replace(/-/g, '').slice(0, 32)}!`;
}

async function fetchClerkUsers() {
  const users = [];
  let offset = 0;
  while (true) {
    const response = await fetch(
      `https://api.clerk.com/v1/users?limit=100&offset=${offset}`,
      {
        headers: { Authorization: `Bearer ${clerkSecretKey}` },
        signal: AbortSignal.timeout(15000)
      }
    );
    if (!response.ok) {
      throw new Error(`Clerk user list failed (${response.status})`);
    }
    const page = await response.json();
    if (!Array.isArray(page) || page.length === 0) break;
    users.push(...page);
    if (page.length < 100) break;
    offset += page.length;
  }
  return users;
}

function getPrimaryEmail(user) {
  const primary = user.email_addresses?.find(
    (email) => email.id === user.primary_email_address_id
  );
  return String(primary?.email_address || user.email_addresses?.[0]?.email_address || '').trim();
}

async function findSupabaseUser(email) {
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw error;
    const match = data?.users?.find(
      (user) => String(user.email || '').toLowerCase() === email.toLowerCase()
    );
    if (match) return match;
    if (!data?.users || data.users.length < 100) break;
  }
  return null;
}

const clerkUsers = await fetchClerkUsers();
const report = [];
const recoveryLinks = [];

for (const clerkUser of clerkUsers) {
  const email = getPrimaryEmail(clerkUser);
  if (!email) {
    report.push({ clerkId: clerkUser.id, email: '', action: 'skipped-no-email' });
    continue;
  }

  let supabaseUser = await findSupabaseUser(email);
  let resetEmailStatus = null;
  if (!supabaseUser && applyChanges) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      email_confirm: true,
      password: randomPassword(),
      user_metadata: {
        clerk_id: clerkUser.id,
        username: clerkUser.username || email.split('@')[0]
      }
    });
    if (error) throw new Error(`Unable to create ${email}: ${error.message}`);
    supabaseUser = data?.user || null;
  }

  if (applyChanges && supabaseUser?.id) {
    const { data: existingProfile } = await supabase
      .from('User control')
      .select('id')
      .eq('id', supabaseUser.id)
      .maybeSingle();

    if (!existingProfile) {
      const membershipType = String(clerkUser.public_metadata?.membership_type || 'free').toLowerCase();
      const membershipExpires = clerkUser.public_metadata?.membership_expires_at || null;
      const { error } = await supabase.from('User control').insert({
        id: supabaseUser.id,
        username: clerkUser.username || email.split('@')[0],
        email,
        membership_type: membershipType,
        membership_expires_at: membershipExpires,
        membership_types: membershipType === 'free' ? [] : [membershipType],
        plan_expires_at: membershipType === 'free'
          ? {}
          : { [membershipType]: membershipExpires },
        updated_at: new Date().toISOString()
      });
      if (error) throw new Error(`Unable to create profile for ${email}: ${error.message}`);
    }

    if (sendResetEmails) {
      if (!publicSupabase) throw new Error('SUPABASE_ANON_KEY is required with --send-reset');
      const { error } = await publicSupabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${siteUrl}/main_reset-password.html`
      });
      if (error) {
        const { data: linkData, error: linkError } = await supabase.auth.admin.generateLink({
          type: 'recovery',
          email,
          options: { redirectTo: `${siteUrl}/main_reset-password.html` }
        });
        if (linkError || !linkData?.properties?.action_link) {
          resetEmailStatus = `failed: ${error.message}`;
        } else {
          resetEmailStatus = 'recovery-link-generated';
          recoveryLinks.push({
            email,
            userId: supabaseUser.id,
            actionLink: linkData.properties.action_link
          });
        }
      } else {
        resetEmailStatus = 'sent';
      }
    }
  }

  report.push({
    clerkId: clerkUser.id,
    email,
    supabaseUserId: supabaseUser?.id || null,
    action: supabaseUser
      ? (applyChanges ? 'synced' : 'would-sync')
      : (applyChanges ? 'created' : 'would-create'),
    ...(resetEmailStatus ? { resetEmail: resetEmailStatus } : {})
  });
}

const reportPath = 'clerk-supabase-migration-report.json';
const recoveryLinksPath = 'clerk-supabase-recovery-links.json';
if (applyChanges) {
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  if (recoveryLinks.length) {
    fs.writeFileSync(recoveryLinksPath, JSON.stringify(recoveryLinks, null, 2));
  }
}
console.log(
  applyChanges
    ? `Migrated ${report.length} Clerk users. Report: ${reportPath}`
    : `Dry run complete: ${report.length} Clerk users found. Re-run with --apply to create users.`
);
