import { checkAlphaMembership } from '../lib/alpha-access.js';

const COOKIE_NAME = '__Host-mgl-alpha';
const COOKIE_MAX_AGE_SECONDS = 900;

function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  const requestHost = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin || !requestHost) return false;

  try {
    return new URL(origin).host === String(requestHost).split(',')[0].trim();
  } catch {
    return false;
  }
}

function clearAccessCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
  );
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (!isSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Same-origin request required' });
  }

  if (req.method === 'DELETE') {
    clearAccessCookie(res);
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authorization = req.headers.authorization || '';
  const accessToken = authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : '';
  if (!accessToken) {
    clearAccessCookie(res);
    return res.status(401).json({ error: 'Sign in with an Alpha account' });
  }

  try {
    const result = await checkAlphaMembership(accessToken);
    if (result.status !== 'allowed') {
      clearAccessCookie(res);
      return res.status(result.status === 'unauthenticated' ? 401 : 403)
        .json({ error: 'An active Alpha membership is required' });
    }

    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${accessToken}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}`
    );
    return res.status(204).end();
  } catch (error) {
    console.error('Alpha access session creation failed:', error.message);
    return res.status(503).json({ error: 'Unable to verify Alpha membership right now' });
  }
}
