import { createHmac, timingSafeEqual } from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { DEVELOPER_MESSENGER_URL, getAssistantAnswer } from './site-assistant.js';

const MAX_BODY_BYTES = 1024 * 1024;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_CONTEXT_MESSAGES = 8;
const CONTEXT_TTL_MS = 30 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const MAX_MESSAGES_PER_WINDOW = 6;
const MAX_CACHE_ENTRIES = 2000;
const conversations = new Map();
const processedMessages = new Map();
const rateLimits = new Map();

function textResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function isValidSignature(rawBody, signature, appSecret) {
  if (!signature?.startsWith('sha256=')) return false;
  const providedHex = signature.slice('sha256='.length);
  if (!/^[\da-f]{64}$/i.test(providedHex)) return false;

  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  const provided = Buffer.from(providedHex, 'hex');
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

function cleanCache(cache, now) {
  for (const [key, value] of cache) {
    if (value.expiresAt <= now) cache.delete(key);
  }
  while (cache.size >= MAX_CACHE_ENTRIES) {
    cache.delete(cache.keys().next().value);
  }
}

function getConversation(senderId) {
  const now = Date.now();
  cleanCache(conversations, now);
  let conversation = conversations.get(senderId);
  if (!conversation) {
    conversation = { messages: [], expiresAt: now + CONTEXT_TTL_MS };
    conversations.set(senderId, conversation);
  }
  conversation.expiresAt = now + CONTEXT_TTL_MS;
  return conversation;
}

function isRateLimited(senderId) {
  const now = Date.now();
  cleanCache(rateLimits, now);
  let bucket = rateLimits.get(senderId);
  if (!bucket || bucket.expiresAt <= now) {
    bucket = { count: 0, expiresAt: now + RATE_WINDOW_MS };
    rateLimits.set(senderId, bucket);
  }
  bucket.count += 1;
  return bucket.count > MAX_MESSAGES_PER_WINDOW;
}

function wasProcessed(messageId) {
  const now = Date.now();
  cleanCache(processedMessages, now);
  if (processedMessages.has(messageId)) return true;
  processedMessages.set(messageId, { expiresAt: now + CONTEXT_TTL_MS });
  return false;
}

function messengerText(answer) {
  return answer.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '$1: $2');
}

function splitMessage(text) {
  const chunks = [];
  let remaining = text.trim();
  while (remaining.length > 1800) {
    let splitAt = remaining.lastIndexOf(' ', 1800);
    if (splitAt < 1000) splitAt = 1800;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function sendMessage(pageId, pageAccessToken, graphVersion, recipientId, text) {
  const url = `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(pageId)}/messages`;
  for (const chunk of splitMessage(text)) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${pageAccessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        recipient: { id: recipientId },
        messaging_type: 'RESPONSE',
        message: { text: chunk }
      }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      console.error(`Messenger Send API returned HTTP ${response.status}`);
      throw new Error('Messenger reply could not be sent');
    }
  }
}

async function processMessage(event, config) {
  const message = event?.message;
  const senderId = event?.sender?.id;
  if (!message || message.is_echo || !senderId || senderId === config.pageId) return;
  if (event.recipient?.id && event.recipient.id !== config.pageId) return;
  if (message.mid && wasProcessed(message.mid)) return;

  const text = typeof message.text === 'string' ? message.text.trim() : '';
  if (!text) return;
  if (text.length > MAX_MESSAGE_LENGTH) {
    await sendMessage(
      config.pageId,
      config.pageAccessToken,
      config.graphVersion,
      senderId,
      'Уучлаарай, асуултаа 1000 тэмдэгтээс богино бичнэ үү.'
    );
    return;
  }
  if (isRateLimited(senderId)) {
    await sendMessage(
      config.pageId,
      config.pageAccessToken,
      config.graphVersion,
      senderId,
      'Та түр хугацаанд олон мессеж илгээлээ. Нэг минутын дараа дахин асуугаарай.'
    );
    return;
  }

  const conversation = getConversation(senderId);
  const isNewConversation = conversation.messages.length === 0;
  while (conversation.messages.length > MAX_CONTEXT_MESSAGES - 2) {
    conversation.messages.splice(0, 2);
  }
  conversation.messages.push({ role: 'user', text });

  const answer = await getAssistantAnswer(conversation.messages, { channel: 'messenger' });
  if (!answer) {
    conversation.messages.pop();
    await sendMessage(
      config.pageId,
      config.pageAccessToken,
      config.graphVersion,
      senderId,
      'Уучлаарай, AI туслах түр хариу өгөх боломжгүй байна. Та https://mglsignal.com/main_contact.html хуудсаар бидэнтэй холбогдоно уу.'
    );
    return;
  }

  let reply = messengerText(answer);
  if (isNewConversation && !reply.includes(DEVELOPER_MESSENGER_URL)) {
    reply = `Хөгжүүлэгчтэй холбогдох / Contact developer: ${DEVELOPER_MESSENGER_URL}\n\n${reply}`;
  }
  await sendMessage(
    config.pageId,
    config.pageAccessToken,
    config.graphVersion,
    senderId,
    reply
  );
  conversation.messages.push({ role: 'model', text: answer });
}

async function processWebhook(payload, config) {
  for (const entry of payload.entry || []) {
    if (entry.id !== config.pageId) continue;
    for (const event of entry.messaging || []) {
      await processMessage(event, config);
    }
  }
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'GET') {
      const verifyToken = process.env.META_VERIFY_TOKEN;
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge');
      if (!verifyToken) return textResponse('Webhook verification is not configured', 503);
      if (mode === 'subscribe' && token === verifyToken && challenge) {
        return textResponse(challenge);
      }
      return textResponse('Forbidden', 403);
    }

    if (request.method !== 'POST') {
      return new Response('Method not allowed', {
        status: 405,
        headers: { Allow: 'GET, POST', 'Cache-Control': 'no-store' }
      });
    }

    const contentLength = Number(request.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return textResponse('Payload too large', 413);
    }

    const appSecret = process.env.META_APP_SECRET;
    const pageId = process.env.META_PAGE_ID;
    const pageAccessToken = process.env.META_PAGE_ACCESS_TOKEN;
    const graphVersion = process.env.META_GRAPH_API_VERSION || 'v27.0';
    if (!appSecret || !pageId || !pageAccessToken) {
      console.error('Messenger webhook is missing Meta app/page configuration');
      return textResponse('Messenger webhook is not configured', 503);
    }
    if (!/^v\d+\.\d+$/.test(graphVersion)) {
      console.error('META_GRAPH_API_VERSION is invalid');
      return textResponse('Messenger webhook configuration is invalid', 503);
    }

    let rawBody;
    let payload;
    try {
      const body = Buffer.from(await request.arrayBuffer());
      if (body.length > MAX_BODY_BYTES) return textResponse('Payload too large', 413);
      rawBody = body.toString('utf8');
      payload = JSON.parse(rawBody);
    } catch (error) {
      console.error('Messenger webhook received an invalid payload:', error);
      return textResponse('Invalid payload', 400);
    }

    if (!isValidSignature(rawBody, request.headers.get('x-hub-signature-256'), appSecret)) {
      return textResponse('Invalid signature', 403);
    }
    if (payload?.object !== 'page' || !Array.isArray(payload.entry)) {
      return textResponse('Unsupported webhook event', 404);
    }

    waitUntil(
      processWebhook(payload, { pageId, pageAccessToken, graphVersion })
        .catch((error) => console.error('Messenger webhook processing failed:', error))
    );
    return textResponse('EVENT_RECEIVED');
  }
};
