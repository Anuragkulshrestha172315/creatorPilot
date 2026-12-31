import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac } from 'node:crypto';
import {
  billingConfig,
  parseEvent,
  verifySignature,
  createSubscription,
} from '../dist/services/billing.service.js';
import { createBillingController } from '../dist/controller/billing.controller.js';
const config = billingConfig({
  RAZORPAY_TEST_KEY_ID: 'rzp_test_demo',
  RAZORPAY_TEST_SECRET: 'secret',
  RAZORPAY_TEST_WEBHOOK_SECRET: 'test',
  MONTHLY_TEST_PLAN_ID: 'plan_a',
  YEARLY_TEST_PLAN_ID: 'plan_b',
  MONTHLY_PRICE_LABEL: 'test',
  YEARLY_PRICE_LABEL: 'test',
  MONTHLY_CYCLES: '12',
  YEARLY_CYCLES: '2',
});
test('reject altered webhook bytes and live configurations', async () => {
  const sig = createHmac('sha256', 'test').update('{}').digest('hex');
  verifySignature(Buffer.from('{}'), sig, 'test');
  assert.throws(() => verifySignature(Buffer.from('{ }'), sig, 'test'));
  assert.equal(billingConfig({ RAZORPAY_TEST_KEY_ID: 'rzp_live_x' }).enabled, false);
  assert.equal(
    await createSubscription(config, 'monthly', async (_, init) => {
      assert.equal(JSON.parse(init.body).plan_id, 'plan_a');
      return Response.json({ id: 'sub_123', plan_id: 'plan_a' });
    }),
    'sub_123',
  );
});
test('map renewals, failures, cancellation and halted subscriptions', () => {
  for (const [event, status] of Object.entries({
    charged: 'active',
    pending: 'pending',
    cancelled: 'cancelled',
    halted: 'halted',
  })) {
    const result = parseEvent(
      Buffer.from(
        JSON.stringify({
          event: 'subscription.' + event,
          created_at: 10,
          payload: { subscription: { entity: { id: 'sub_1', current_end: 20 } } },
        }),
      ),
    );
    assert.equal(result.status, status);
  }
});
test('a payment cannot verify a foreign subscription', async () => {
  const c = createBillingController({
    config,
    dao: { subscription: async (u) => (u === 'owner' ? { providerId: 'sub_1' } : null) },
  });
  const err = await new Promise((resolve) =>
    c.verify(
      { authUser: { id: 'other' }, body: { userId: 'owner', razorpay_subscription_id: 'sub_1' } },
      {},
      resolve,
    ),
  );
  assert.equal(err.statusCode, 404);
});
