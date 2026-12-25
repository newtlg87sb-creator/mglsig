import { createClerkClient, verifyToken } from '@clerk/backend';

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const clerkSecretKey = process.env.CLERK_SECRET_KEY;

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

function getProfileMembership(user, clerkPayload) {
  const metadata = user?.publicMetadata || {};
  return {
    membership_type: metadata.membership_type || 'free',
    membership_expires_at: metadata.membership_expires_at || null,
    clerk_id: clerkPayload?.sub || null
  };
}

function getUserMembership(user) {
  return {
    membership_type: user?.publicMetadata?.membership_type || 'free',
    membership_expires_at: user?.publicMetadata?.membership_expires_at || null
  };
}

export async function checkAlphaMembership(accessToken) {
  if (!clerkSecretKey) {
    throw new Error('Clerk access configuration is missing');
  }

  let clerkPayload;
  try {
    clerkPayload = await verifyToken(accessToken, { secretKey: clerkSecretKey });
  } catch (error) {
    return { status: 'unauthenticated' };
  }
  if (!clerkPayload?.sub) {
    return { status: 'unauthenticated' };
  }

  const clerk = createClerkClient({ secretKey: clerkSecretKey });
  let user;
  try {
    user = await clerk.users.getUser(clerkPayload.sub);
  } catch (error) {
    user = null;
  }
  if (isActiveAlpha(getUserMembership(user))) {
    return { status: 'allowed' };
  }

  if (!supabaseUrl || !supabaseApiKey) {
    return { status: 'denied' };
  }

  const profileId = user?.externalId || clerkPayload.sub;

  const profileIds = [...new Set([profileId, clerkPayload.sub].filter(Boolean))];
  let profiles = [];

  for (const id of profileIds) {
    const profileUrl = new URL(`${supabaseUrl}/rest/v1/User%20control`);
    profileUrl.search = new URLSearchParams({
      select: 'membership_type,membership_expires_at,membership_types,plan_expires_at',
      id: `eq.${id}`
    });
    const profileResponse = await fetch(profileUrl, {
      headers: {
        apikey: supabaseApiKey,
        Authorization: `Bearer ${supabaseApiKey}`
      },
      signal: AbortSignal.timeout(8000)
    });

    if (profileResponse.status === 401) {
      return { status: 'unauthenticated' };
    }
    if (!profileResponse.ok) {
      throw new Error(`Supabase membership lookup failed (${profileResponse.status})`);
    }

    const rows = await profileResponse.json();
    if (Array.isArray(rows) && rows.length) {
      profiles = rows;
      break;
    }
  }

  if (!profiles.length) {
    profiles = [getProfileMembership(user, clerkPayload)];
  } else {
    const metadata = getProfileMembership(user, clerkPayload);
    if (isActiveAlpha(metadata)) {
      profiles = [metadata];
    }
  }

  return {
    status: Array.isArray(profiles) && isActiveAlpha(profiles[0])
      ? 'allowed'
      : 'denied'
  };
}
