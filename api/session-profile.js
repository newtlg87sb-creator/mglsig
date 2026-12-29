import { createClient } from '@supabase/supabase-js';
import { getSupabaseBearerToken } from '../lib/supabase-auth.js';

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function getActivePlanExpiration(profile, plan, now) {
  const planExpirations = isObject(profile?.plan_expires_at) ? profile.plan_expires_at : {};
  const expiration = planExpirations[plan]
    ? Date.parse(planExpirations[plan])
    : profile?.membership_expires_at
      ? Date.parse(profile.membership_expires_at)
      : null;
  if (expiration === null) return Infinity;
  return Number.isFinite(expiration) && expiration > now ? expiration : null;
}

function getBearerToken(req) {
  const authorization = req.headers.authorization || '';
  return authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : '';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!supabase || !supabaseApiKey) {
    return res.status(503).json({ error: 'Supabase authentication is not configured' });
  }

  const accessToken = getSupabaseBearerToken(req);
  if (!accessToken) {
    return res.status(401).json({ error: 'No Supabase session' });
  }

  try {
    const { data, error } = await supabase.auth.getUser(accessToken);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid Supabase session' });
    }
    const user = data.user;
    const profileId = user.id;
    const primaryEmail = user.email || '';

    let profile = null;
    const { data: profiles, error: profileError } = await supabase
      .from('User control')
      .select('username,membership_type,membership_expires_at,membership_types,plan_expires_at')
      .eq('id', profileId)
      .limit(1);
    if (profileError) {
      throw new Error(`Supabase profile lookup failed: ${profileError.message}`);
    }
    if (Array.isArray(profiles) && profiles[0]) profile = profiles[0];

    if (!profile) {
      profile = {
        username: user.user_metadata?.username || (primaryEmail ? primaryEmail.split('@')[0] : 'User'),
        membership_type: 'free',
        membership_expires_at: null,
        membership_types: [],
        plan_expires_at: {}
      };
      await supabase.from('User control').upsert({
        id: profileId,
        username: profile.username,
        email: primaryEmail,
        membership_type: 'free',
        membership_expires_at: null,
        membership_types: [],
        plan_expires_at: {},
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
    }

    let membershipTypes = Array.isArray(profile.membership_types)
      ? profile.membership_types.map((plan) => String(plan).toLowerCase())
      : [];
    const currentType = String(profile.membership_type || '').toLowerCase();
    if (currentType !== 'free' && !membershipTypes.includes(currentType)) {
      membershipTypes.push(currentType);
    }
    const now = Date.now();
    membershipTypes = membershipTypes.filter((plan) => {
      if (plan === 'free') return false;
      const expiration = getActivePlanExpiration(profile, plan, now);
      return expiration !== null;
    });
    if (!membershipTypes.includes(currentType) && currentType !== 'free') {
      profile.membership_type = 'free';
      profile.membership_expires_at = null;
    }
    const alphaExpiration = getActivePlanExpiration(profile, 'alpha', now);
    if (alphaExpiration !== null && membershipTypes.includes('alpha')) {
      for (const plan of ['beta', 'gamma', 'delta', 'epsilon']) {
        if (!membershipTypes.includes(plan)) membershipTypes.push(plan);
      }
      if (Number.isFinite(alphaExpiration)) {
        const inheritedExpirations = isObject(profile.plan_expires_at)
          ? { ...profile.plan_expires_at }
          : {};
        const alphaExpirationIso = new Date(alphaExpiration).toISOString();
        for (const plan of ['beta', 'gamma', 'delta', 'epsilon']) {
          inheritedExpirations[plan] = alphaExpirationIso;
        }
        profile.plan_expires_at = inheritedExpirations;
      }
    }
    profile.membership_types = [...new Set(membershipTypes)];
    profile.plan_expires_at = isObject(profile.plan_expires_at) ? profile.plan_expires_at : {};

    return res.status(200).json({
      id: profileId,
      username:
        profile?.username ||
        user.user_metadata?.username ||
        (primaryEmail ? primaryEmail.split('@')[0] : 'User'),
      email: primaryEmail || '',
      membership_type: profile?.membership_type || 'free',
      membership_expires_at: profile?.membership_expires_at || null,
      membership_types: profile?.membership_types || [],
      plan_expires_at: profile?.plan_expires_at || {}
    });
  } catch (error) {
    console.error('Supabase session profile lookup failed:', error.message);
    return res.status(401).json({ error: 'Invalid Supabase session' });
  }
}
