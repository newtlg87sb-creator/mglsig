import { createClerkClient, verifyToken } from '@clerk/backend';

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const clerkSecretKey = process.env.CLERK_SECRET_KEY;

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
      const profileUrl = new URL(`${supabaseUrl}/rest/v1/User%20control`);
      profileUrl.search = new URLSearchParams({
        select: 'username,membership_type,membership_expires_at',
        id: `eq.${profileId}`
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
        profile = Array.isArray(profiles) ? profiles[0] || null : null;
      }
    }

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
      membership_expires_at: profile?.membership_expires_at || null
    });
  } catch (error) {
    console.error('Clerk session profile lookup failed:', error.message);
    return res.status(401).json({ error: 'Invalid Clerk session' });
  }
}
