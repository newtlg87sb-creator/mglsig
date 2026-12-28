import { createClient } from '@supabase/supabase-js';
import { createClerkClient } from '@clerk/backend';
import { toSupabaseClerkProfile } from '../lib/clerk-user-sync.js';

const applyChanges = process.argv.includes('--apply');
const clerkSecretKey = process.env.CLERK_SECRET_KEY;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!clerkSecretKey) {
  throw new Error('CLERK_SECRET_KEY is required');
}
if (applyChanges && (!supabaseUrl || !supabaseServiceRoleKey)) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required with --apply');
}

const clerk = createClerkClient({ secretKey: clerkSecretKey });
const supabase = applyChanges
  ? createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })
  : null;
const pageSize = 100;
let offset = 0;
let synced = 0;

while (true) {
  const page = await clerk.users.getUserList({ limit: pageSize, offset });
  const users = page.data || [];

  for (const user of users) {
    const profile = toSupabaseClerkProfile(user);
    if (supabase) {
      const { error } = await supabase
        .from('clerk_user_profiles')
        .upsert(profile, { onConflict: 'clerk_user_id' });
      if (error) {
        throw new Error(`Supabase profile sync failed for one Clerk user: ${error.message}`);
      }
    }
    synced++;
  }

  if (users.length < pageSize) break;
  offset += users.length;
}

console.log(
  applyChanges
    ? `Synced ${synced} Clerk profiles to Supabase.`
    : `Dry run complete: ${synced} Clerk profiles would be synced. Re-run with --apply to write them.`
);
