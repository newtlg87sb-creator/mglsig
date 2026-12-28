import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const webhookSecret = process.env.WIRE_WEBHOOK_SECRET;
const supabase = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey)
  : null;
const maxBodyBytes = 1024 * 1024;
const signatureToleranceSeconds = 300;
const deltaAmount = 18000;

export const config = {
  api: {
    bodyParser: false
  }
};

export function isValidWireWebhookSignature(rawBody, signatureHeader, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!Buffer.isBuffer(rawBody) || typeof signatureHeader !== 'string' || !secret) {
    return false;
  }

  const fields = signatureHeader.split(',').map(field => field.trim().split('=', 2));
  const timestamps = fields.filter(([key]) => key === 't').map(([, value]) => value);
  const signatures = fields.filter(([key]) => key === 'v1').map(([, value]) => value);
  if (timestamps.length !== 1 || !/^\d+$/.test(timestamps[0]) || !signatures.length) {
    return false;
  }

  const timestamp = Number(timestamps[0]);
  if (
    !Number.isSafeInteger(timestamp) ||
    Math.abs(nowSeconds - timestamp) > signatureToleranceSeconds
  ) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest();

  return signatures.some(signature => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
    const received = Buffer.from(signature, 'hex');
    return received.length === expected.length && crypto.timingSafeEqual(received, expected);
  });
}

async function readRawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBodyBytes) {
      throw new Error('Webhook payload exceeds the size limit');
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks, size);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).send('Method not allowed');
  }
  if (!webhookSecret || !supabase) {
    console.error('Wire webhook configuration is incomplete');
    return res.status(503).send('Webhook service is not configured');
  }

  let rawBody;
  try {
    rawBody = await readRawBody(req);
  } catch (error) {
    console.error('Failed to read Wire webhook body:', error.message);
    return res.status(413).send('Invalid webhook body');
  }

  if (!isValidWireWebhookSignature(
    rawBody,
    req.headers['wirepayment-signature'],
    webhookSecret
  )) {
    console.error('Rejected Wire webhook with invalid signature');
    return res.status(400).send('Invalid signature');
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).send('Invalid webhook JSON');
  }
  if (event?.type !== 'payment_intent.succeeded') {
    return res.status(200).send('Event ignored');
  }

  const paymentIntent = event.data;
  if (
    typeof event.id !== 'string' ||
    typeof paymentIntent?.id !== 'string' ||
    !/^pi_[a-z0-9]+$/i.test(paymentIntent.id) ||
    paymentIntent.status !== 'succeeded' ||
    paymentIntent.amount !== deltaAmount ||
    String(paymentIntent.currency).toUpperCase() !== 'MNT' ||
    typeof paymentIntent.charge !== 'string' ||
    !paymentIntent.charge
  ) {
    console.error('Rejected Wire payment event with invalid Delta payment details');
    return res.status(400).send('Invalid payment details');
  }

  try {
    const { data: order, error: orderError } = await supabase
      .from('subscription_orders')
      .select('order_id, plan, price_amount, price_currency, pay_currency')
      .eq('invoice_id', paymentIntent.id)
      .maybeSingle();
    if (orderError) {
      console.error('Failed to look up Wire subscription order:', orderError.message);
      return res.status(500).send('Unable to verify payment order');
    }
    if (!order) {
      return res.status(200).send('No matching subscription order');
    }
    if (
      order.plan !== 'delta' ||
      Number(order.price_amount) !== deltaAmount ||
      String(order.price_currency).toLowerCase() !== 'mnt' ||
      String(order.pay_currency).toLowerCase() !== 'wire'
    ) {
      console.error('Wire payment does not match the stored Delta order');
      return res.status(400).send('Payment does not match a valid order');
    }

    const { data: processed, error: activationError } = await supabase.rpc(
      'activate_subscription_order',
      {
        p_order_id: order.order_id,
        p_invoice_id: paymentIntent.id,
        p_payment_id: paymentIntent.charge,
        p_paid_amount: paymentIntent.amount,
        p_paid_currency: 'mnt',
        p_pay_currency: 'wire'
      }
    );
    if (activationError) {
      console.error('Failed to activate Delta after Wire payment:', activationError.message);
      return res.status(500).send('Unable to activate subscription');
    }

    return res.status(200).send(processed ? 'Delta subscription activated' : 'Payment already processed');
  } catch (error) {
    console.error('Wire webhook failed:', error.message);
    return res.status(500).send('Internal Server Error');
  }
}
