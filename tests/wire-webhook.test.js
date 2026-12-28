import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import paymentsHandler from '../api/payments.js';
import { isValidWireWebhookSignature } from '../api/wire-webhook.js';

const secret = 'whsec_test_secret';

function createSignature(body, timestamp) {
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.`)
    .update(body)
    .digest('hex');
  return `t=${timestamp},v1=${signature}`;
}

test('accepts a fresh signature over the exact raw webhook body', () => {
  const timestamp = 1_800_000_000;
  const body = Buffer.from('{"type":"payment_intent.succeeded"}');

  assert.equal(
    isValidWireWebhookSignature(body, createSignature(body, timestamp), secret, timestamp),
    true
  );
});

test('rejects a modified body and an expired signature', () => {
  const timestamp = 1_800_000_000;
  const body = Buffer.from('{"type":"payment_intent.succeeded"}');
  const signature = createSignature(body, timestamp);

  assert.equal(
    isValidWireWebhookSignature(Buffer.from('{"type":"payment_intent.canceled"}'), signature, secret, timestamp),
    false
  );
  assert.equal(
    isValidWireWebhookSignature(body, signature, secret, timestamp + 301),
    false
  );
});

test('Wire checkout rejects plans other than Delta', async () => {
  const response = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  await paymentsHandler({
    method: 'POST',
    query: { action: 'wire-subscription' },
    headers: {},
    body: { plan: 'alpha' }
  }, response);

  assert.equal(response.statusCode, 400);
  assert.match(response.body.error, /Delta/);
});
