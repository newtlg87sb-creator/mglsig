const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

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
  if (!supabaseUrl || !supabaseApiKey) {
    throw new Error('Supabase access configuration is missing');
  }

  const headers = {
    apikey: supabaseApiKey,
    Authorization: `Bearer ${accessToken}`
  };
  const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers,
    signal: AbortSignal.timeout(8000)
  });

  if (authResponse.status === 401 || authResponse.status === 403) {
    return { status: 'unauthenticated' };
  }
  if (!authResponse.ok) {
    throw new Error(`Supabase auth verification failed (${authResponse.status})`);
  }

  const user = await authResponse.json();
  if (!user?.id) {
    return { status: 'unauthenticated' };
  }

  const profileUrl = new URL(`${supabaseUrl}/rest/v1/User%20control`);
  profileUrl.search = new URLSearchParams({
    select: 'membership_type,membership_expires_at',
    id: `eq.${user.id}`
  });
  const profileResponse = await fetch(profileUrl, {
    headers,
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
