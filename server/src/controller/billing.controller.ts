import type * as billing from '../dao/billing.dao.js';
import {
  billingConfig,
  verifySignature,
  createSubscription,
  parseEvent,
} from '../services/billing.service.js';
import { endpoint, field } from './studio.controller.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { apiResponse } from '../utils/apiResponse.js';

export function createBillingController({
  dao,
  config = billingConfig(),
  create = createSubscription,
}: {
  dao: typeof billing;
  config?: ReturnType<typeof billingConfig>;
  create?: typeof createSubscription;
}) {
  const requireTest = () => {
    if (!config.enabled) throw new AppError(503, 'Test billing is disabled.');
  };
  return {
    status: endpoint(async (u) => ({
      enabled: config.enabled,
      plans: config.enabled ? config.plans.map(({ price, plan }) => ({ price, plan })) : [],
      subscription: await dao.subscription(u),
    })),
    start: endpoint(async (u, b) => {
      requireTest();
      const plan = field(b.plan, 12);
      if (!config.plans.some((p) => p.plan === plan)) throw new AppError(400, 'Invalid plan.');
      return { key: config.key, subscription_id: await dao.subscribe(u, plan, () => create(config, plan)) };
    }),
    verify: endpoint(async (u, b) => {
      requireTest();
      const row = await dao.subscription(u);
      if (!row?.providerId || row.providerId !== b.razorpay_subscription_id)
        throw new AppError(404, 'Subscription not found.');
      verifySignature(
        field(b.razorpay_payment_id, 100) + '|' + row.providerId,
        b.razorpay_signature,
        config.secret,
      );
      return { verified: true };
    }),
    webhook: asyncHandler(async (req, res) => {
      requireTest();
      if (!Buffer.isBuffer(req.body)) throw new AppError(400, 'Expected raw JSON.');
      verifySignature(req.body, req.get('x-razorpay-signature'), config.webhook);
      const event = parseEvent(req.body);
      const data = event
        ? await dao.recordEvent(field(req.get('x-razorpay-event-id'), 200), event)
        : { ignored: true };
      res.json(apiResponse({ message: 'Received.', data }));
    }),
  };
}
