import { createClerkClient, verifyToken } from '@clerk/backend';

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const clerkSecretKey = process.env.CLERK_SECRET_KEY;

function isActiveAlpha(profile) {
  if (String(profile?.membership_type || '').toLowerCase() !== 'alpha') {
    return false;
  }

  if (!profile.membership_expires_at) {
    return true;
  }

  const expiration = Date.parse(profile.membership_expires_at);
  return Number.isFinite(expiration) && expiration > Date.now();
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

  if (!supabaseUrl || !supabaseApiKey) {
    throw new Error('Supabase access configuration is missing');
  }

  const clerk = createClerkClient({ secretKey: clerkSecretKey });
  const user = await clerk.users.getUser(clerkPayload.sub);
  const profileId = user.externalId || clerkPayload.sub;

  const profileUrl = new URL(`${supabaseUrl}/rest/v1/User%20control`);
  profileUrl.search = new URLSearchParams({
    select: 'membership_type,membership_expires_at',
    id: `eq.${profileId}`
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

  const profiles = await profileResponse.json();
  return {
    status: Array.isArray(profiles) && isActiveAlpha(profiles[0])
      ? 'allowed'
      : 'denied'
  };
}
