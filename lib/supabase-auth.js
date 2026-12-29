import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseApiKey = process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export function getSupabaseBearerToken(req) {
  const authorization = req.headers?.authorization || '';
  return authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length).trim()
    : '';
}

export function isLikelySupabaseAccessToken(accessToken) {
  if (typeof accessToken !== 'string') return false;
  const parts = accessToken.split('.');
  if (parts.length !== 3) return false;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    const issuer = String(payload.iss || '').toLowerCase();
    const audience = Array.isArray(payload.aud)
      ? payload.aud.map((value) => String(value).toLowerCase())
      : [String(payload.aud || '').toLowerCase()];
    const supabaseRef = supabaseUrl.match(/https:\/\/([^.]+)\.supabase\.co/i)?.[1];
    const validIssuer =
      !issuer ||
      issuer.includes('supabase.co') ||
      (supabaseRef ? issuer.includes(supabaseRef) : false);
    const validAudience =
      audience.includes('authenticated') ||
      audience.some((value) => value.includes('authenticated'));
    return validIssuer && validAudience;
  } catch {
    return false;
  }
}

export async function getSupabaseUser(accessToken) {
  if (!supabaseUrl || !supabaseApiKey || !accessToken) return null;
  if (!isLikelySupabaseAccessToken(accessToken)) return null;
  const supabase = createClient(supabaseUrl, supabaseApiKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } }
  });
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error) return null;
  return data?.user || null;
}
