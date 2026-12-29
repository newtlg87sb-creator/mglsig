import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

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

const args = process.argv.slice(2);
const applyChanges = args.includes('--apply');
const values = args.filter((arg) => !arg.startsWith('--'));
let emailOrUsername = values[0] || '';
let plan = (values[1] || 'delta').trim().toLowerCase();
let days = Number(values[2] || 30);

for (const arg of args) {
  if (arg.startsWith('--user=')) emailOrUsername = arg.slice('--user='.length).trim();
  if (arg.startsWith('--plan=')) plan = arg.slice('--plan='.length).trim().toLowerCase();
  if (arg.startsWith('--days=')) days = Number(arg.slice('--days='.length));
}

const allowedPlans = new Set(['free', 'alpha', 'beta', 'gamma', 'delta', 'epsilon']);
if (!emailOrUsername) {
  throw new Error('Usage: npm run grant:membership -- --user="user@example.com" --plan=delta --days=30 [--apply]');
}
if (!allowedPlans.has(plan)) {
  throw new Error(`Invalid plan. Use: ${[...allowedPlans].join(', ')}`);
}
if (!Number.isInteger(days) || days < 1 || days > 3650) {
  throw new Error('Days must be an integer between 1 and 3650');
}

const supabaseUrl = (process.env.SUPABASE_URL || '')
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const needle = emailOrUsername.trim().toLowerCase();
let user = null;

for (let page = 1; page <= 100 && !user; page += 1) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 100 });
  if (error) throw error;

  user = (data?.users || []).find((candidate) => {
    const email = String(candidate.email || '').toLowerCase();
    const username = String(candidate.user_metadata?.username || '').toLowerCase();
    return email === needle ||
      username === needle ||
      email.split('@')[0].toLowerCase() === needle;
  }) || null;

  if (!data?.users || data.users.length < 100) break;
}

if (!user) {
  throw new Error(`User not found: ${emailOrUsername}`);
}

const { data: profile, error: profileError } = await supabase
  .from('User control')
  .select('id,username,email,membership_type,membership_expires_at,membership_types,plan_expires_at')
  .eq('id', user.id)
  .maybeSingle();
if (profileError) throw profileError;

let expiresAt = null;
let membershipTypes = [];
let planExpires = {};

if (profile) {
  membershipTypes = Array.isArray(profile.membership_types)
    ? profile.membership_types.map((item) => String(item).toLowerCase())
    : [];
  planExpires = profile.plan_expires_at &&
    typeof profile.plan_expires_at === 'object' &&
    !Array.isArray(profile.plan_expires_at)
    ? { ...profile.plan_expires_at }
    : {};
}

if (plan !== 'free') {
  const currentPlanExpiration = planExpires[plan]
    ? Date.parse(planExpires[plan])
    : profile?.membership_type?.toLowerCase() === plan
      ? Date.parse(profile.membership_expires_at)
      : null;
  const baseTime = Number.isFinite(currentPlanExpiration) && currentPlanExpiration > Date.now()
    ? currentPlanExpiration
    : Date.now();
  expiresAt = new Date(baseTime + days * 24 * 60 * 60 * 1000).toISOString();
  if (!membershipTypes.includes(plan)) membershipTypes.push(plan);
  planExpires[plan] = expiresAt;
} else {
  membershipTypes = membershipTypes.filter((item) => item !== 'free');
  delete planExpires.free;
}

const update = plan === 'free'
  ? {
      membership_type: 'free',
      membership_expires_at: null,
      membership_types: membershipTypes,
      plan_expires_at: planExpires,
      updated_at: new Date().toISOString()
    }
  : {
      membership_type: plan,
      membership_expires_at: expiresAt,
      membership_types: membershipTypes,
      plan_expires_at: planExpires,
      updated_at: new Date().toISOString()
    };

console.log(JSON.stringify({
  mode: applyChanges ? 'apply' : 'dry-run',
  user: {
    id: user.id,
    email: user.email,
    username: profile?.username || user.user_metadata?.username || user.email?.split('@')[0]
  },
  plan,
  days,
  expiresAt,
  update
}, null, 2));

if (!applyChanges) {
  console.log('\nRun the same command with --apply to save this membership.');
  process.exit(0);
}

const { data: updated, error: updateError } = await supabase
  .from('User control')
  .update(update)
  .eq('id', user.id)
  .select('id,username,email,membership_type,membership_expires_at,membership_types,plan_expires_at')
  .maybeSingle();
if (updateError) throw updateError;
if (!updated) throw new Error(`Profile row not found for ${user.email}`);

console.log('\nMembership updated successfully.');
