import { createClerkClient, verifyToken } from '@clerk/backend';

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const clerkSecretKey = process.env.CLERK_SECRET_KEY;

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
  if (!clerkSecretKey) {
    return res.status(503).json({ error: 'Clerk configuration is missing' });
  }

  const accessToken = getBearerToken(req);
  if (!accessToken) {
    return res.status(401).json({ error: 'No Clerk session' });
  }

  try {
    const payload = await verifyToken(accessToken, { secretKey: clerkSecretKey });
    if (!payload?.sub) {
      return res.status(401).json({ error: 'Invalid Clerk session' });
    }

    const clerk = createClerkClient({ secretKey: clerkSecretKey });
    const user = await clerk.users.getUser(payload.sub);
    const profileId = user.externalId || payload.sub;
    const primaryEmail =
      user.primaryEmailAddressId
        ? user.emailAddresses.find((email) => email.id === user.primaryEmailAddressId)?.emailAddress
        : user.emailAddresses[0]?.emailAddress;

    let profile = null;
    if (supabaseUrl && supabaseApiKey) {
      const profileIds = [...new Set([profileId, payload.sub].filter(Boolean))];
      for (const id of profileIds) {
        const profileUrl = new URL(`${supabaseUrl}/rest/v1/User%20control`);
        profileUrl.search = new URLSearchParams({
          select: 'username,membership_type,membership_expires_at,membership_types,plan_expires_at',
          id: `eq.${id}`
        });
        const response = await fetch(profileUrl, {
          headers: {
            apikey: supabaseApiKey,
            Authorization: `Bearer ${supabaseApiKey}`
          },
          signal: AbortSignal.timeout(8000)
        });
        if (response.ok) {
          const profiles = await response.json();
          if (Array.isArray(profiles) && profiles[0]) {
            profile = profiles[0];
            break;
          }
        }
      }
    }

    if (!profile) {
      const metadata = user.publicMetadata || {};
      profile = {
        username:
          user.username ||
          user.firstName ||
          (primaryEmail ? primaryEmail.split('@')[0] : 'User'),
        membership_type: metadata.membership_type || 'free',
        membership_expires_at: metadata.membership_expires_at || null,
        membership_types: [],
        plan_expires_at: {}
      };
    } else {
      const metadata = user.publicMetadata || {};
      const metadataExpires = metadata.membership_expires_at
        ? Date.parse(metadata.membership_expires_at)
        : null;
      const metadataActive = String(metadata.membership_type || '').toLowerCase().trim() === 'alpha' &&
        (metadataExpires === null || (Number.isFinite(metadataExpires) && metadataExpires > Date.now()));
      if (metadataActive && String(profile.membership_type || '').toLowerCase().trim() !== 'alpha') {
        profile.membership_type = 'alpha';
        profile.membership_expires_at = metadata.membership_expires_at || null;
      }
    }

    const membershipTypes = Array.isArray(profile.membership_types)
      ? profile.membership_types.map((plan) => String(plan).toLowerCase())
      : [];
    const currentType = String(profile.membership_type || '').toLowerCase();
    if (currentType !== 'free' && !membershipTypes.includes(currentType)) {
      membershipTypes.push(currentType);
    }
    const now = Date.now();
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
      clerkId: payload.sub,
      username:
        profile?.username ||
        user.username ||
        user.firstName ||
        (primaryEmail ? primaryEmail.split('@')[0] : 'User'),
      email: primaryEmail || '',
      membership_type: profile?.membership_type || 'free',
      membership_expires_at: profile?.membership_expires_at || null,
      membership_types: profile?.membership_types || [],
      plan_expires_at: profile?.plan_expires_at || {}
    });
  } catch (error) {
    console.error('Clerk session profile lookup failed:', error.message);
    return res.status(401).json({ error: 'Invalid Clerk session' });
  }
}
