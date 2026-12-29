import { getSupabaseUser } from './supabase-auth.js';

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

function isActiveAlpha(profile) {
  const types = Array.isArray(profile?.membership_types)
    ? profile.membership_types.map((plan) => String(plan).toLowerCase())
    : [];
  if (String(profile?.membership_type || '').toLowerCase().trim() === 'alpha') {
    types.push('alpha');
  }
  if (!types.includes('alpha')) {
    return false;
  }

  const alphaExpiration = profile?.plan_expires_at?.alpha
    ? Date.parse(profile.plan_expires_at.alpha)
    : profile.membership_expires_at
      ? Date.parse(profile.membership_expires_at)
      : null;

  if (alphaExpiration === null) {
    return true;
  }

  return Number.isFinite(alphaExpiration) && alphaExpiration > Date.now();
}


export async function checkAlphaMembership(accessToken) {
  if (!supabaseUrl || !supabaseApiKey) {
    throw new Error('Supabase access configuration is missing');
  }
  const user = await getSupabaseUser(accessToken);
  if (!user) {
    return { status: 'unauthenticated' };
  }
  const profileUrl = new URL(`${supabaseUrl}/rest/v1/User%20control`);
  profileUrl.search = new URLSearchParams({
    select: 'membership_type,membership_expires_at,membership_types,plan_expires_at',
    id: `eq.${user.id}`
  });
  const profileResponse = await fetch(profileUrl, {
    headers: { apikey: supabaseApiKey, Authorization: `Bearer ${supabaseApiKey}` },
    signal: AbortSignal.timeout(8000)
  });
  if (!profileResponse.ok) {
    throw new Error(`Supabase membership lookup failed (${profileResponse.status})`);
  }
  const profiles = await profileResponse.json();

  return {
    status: Array.isArray(profiles) && isActiveAlpha(profiles[0])
      ? 'allowed'
      : 'denied'
  };
}
