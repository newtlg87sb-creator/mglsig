import { createClient } from '@supabase/supabase-js';
import { verifyWebhook } from '@clerk/backend/webhooks';
import { toSupabaseClerkProfile } from '../lib/clerk-user-sync.js';

const MAX_BODY_BYTES = 1024 * 1024;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = supabaseUrl && supabaseServiceRoleKey
  ? createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })
  : null;

export const config = {
  api: { bodyParser: false }
};

async function readRawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('Webhook payload is too large');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function getRequestHeaders(headers) {
  const result = new Headers();
  for (const [name, value] of Object.entries(headers || {})) {
    if (typeof value === 'string') {
      result.set(name, value);
    } else if (Array.isArray(value)) {
      result.set(name, value.join(', '));
    }
  }
  return result;
}

async function syncUserEvent(event) {
  if (!supabase) {
    throw new Error('Supabase service-role configuration is missing');
  }

  if (!event.data || typeof event.data.id !== 'string' || !event.data.id) {
    throw new Error('Clerk user event is missing its user ID');
  }

  if (event.type === 'user.deleted') {
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('clerk_user_profiles')
      .update({ deleted_at: now, synced_at: now })
      .eq('clerk_user_id', event.data.id)
      .select('clerk_user_id')
      .maybeSingle();
    if (error) {
      throw new Error(`Supabase Clerk profile deletion sync failed: ${error.message}`);
    }
    if (!data) {
      const { error: insertError } = await supabase
        .from('clerk_user_profiles')
        .upsert({
          clerk_user_id: event.data.id,
          deleted_at: now,
          synced_at: now
        }, { onConflict: 'clerk_user_id' });
      if (insertError) {
        throw new Error(`Supabase Clerk profile tombstone failed: ${insertError.message}`);
      }
    }
    return;
  }

  const profile = toSupabaseClerkProfile(event.data);
  const { error } = await supabase
    .from('clerk_user_profiles')
    .upsert(profile, { onConflict: 'clerk_user_id' });

  if (error) {
    throw new Error(`Supabase Clerk profile sync failed: ${error.message}`);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).send('Method not allowed');
  }
  if (!process.env.CLERK_WEBHOOK_SIGNING_SECRET) {
    console.error('Clerk webhook signing secret is not configured');
    return res.status(503).send('Webhook service is not configured');
  }
  if (!supabase) {
    console.error('Supabase service-role configuration is not complete');
    return res.status(503).send('Webhook service is not configured');
  }

  let event;
  try {
    const rawBody = await readRawBody(req);
    const request = new Request('https://mglsignal.com/api/clerk-webhook', {
      method: 'POST',
      headers: getRequestHeaders(req.headers),
      body: rawBody
    });
    event = await verifyWebhook(request);
  } catch (error) {
    if (error.statusCode === 413) {
      return res.status(413).send(error.message);
    }
    console.error('Clerk webhook verification failed:', error.message);
    return res.status(400).send('Webhook could not be verified or processed');
  }

  if (event.type === 'user.created' || event.type === 'user.updated' || event.type === 'user.deleted') {
    try {
      await syncUserEvent(event);
    } catch (error) {
      console.error('Clerk user sync failed:', error.message);
      return res.status(500).send('User sync failed');
    }
  }

  return res.status(200).send('Webhook received');
}
