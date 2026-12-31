import { createHmac, timingSafeEqual } from 'node:crypto';
import { AppError } from '../utils/AppError.js';

export function verifySignature(body: Buffer | string, signature: unknown, secret: string) {
  if (
    typeof signature !== 'string' ||
    !secret ||
    !/^\w{64}$/.test(signature) ||
    !/^[a-f\d]+$/i.test(signature) ||
    !timingSafeEqual(createHmac('sha256', secret).update(body).digest(), Buffer.from(signature, 'hex'))
  )
    throw new AppError(400, 'Invalid payment signature.');
}
export function billingConfig(config = process.env) {
  const key = config.RAZORPAY_TEST_KEY_ID ?? '';
  const secret = config.RAZORPAY_TEST_SECRET ?? '';
  const webhook = config.RAZORPAY_TEST_WEBHOOK_SECRET ?? '';
  const plans = ['monthly', 'yearly'].map((plan) => {
    const prefix = plan.toUpperCase();
    return {
      plan,
      id: config[prefix + '_TEST_PLAN_ID'],
      price: config[prefix + '_PRICE_LABEL'],
      cycles: Number(config[prefix + '_CYCLES']),
    };
  });
  const enabled =
    /^rzp_test_[a-zA-Z0-9]+$/.test(key) &&
    !!secret &&
    !!webhook &&
    plans.every(
      (p) => p.price && p.id?.startsWith('plan_') && Number.isSafeInteger(p.cycles) && p.cycles > 0,
    );
  return { enabled, key, secret, webhook, plans };
}
export const createSubscription = async (
  config: ReturnType<typeof billingConfig>,
  plan: string,
  fetchImpl = fetch,
) => {
  const selection = config.plans.find((p) => p.plan === plan);
  if (!config.enabled || !selection) throw new AppError(400, 'Choose a configured test plan.');
  const response = await fetchImpl('https://api.razorpay.com/v1/subscriptions', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Basic ' + Buffer.from(config.key + ':' + config.secret).toString('base64'),
    },
    body: JSON.stringify({ plan_id: selection.id, total_count: selection.cycles, customer_notify: 0 }),
  });
  if (!response.ok) throw new AppError(502, 'Test subscription could not be created.');
  const row = await response.json();
  if (typeof row.id !== 'string' || !/^sub_\w+$/.test(row.id) || row.plan_id !== selection.id)
    throw new AppError(502, 'Invalid subscription response.');
  return row.id as string;
};
const states: Record<string, string> = {
  'subscription.activated': 'active',
  'subscription.charged': 'active',
  'subscription.resumed': 'active',
  'subscription.pending': 'pending',
  'subscription.halted': 'halted',
  'subscription.cancelled': 'cancelled',
  'subscription.paused': 'paused',
  'subscription.completed': 'completed',
  'subscription.expired': 'expired',
};
export function parseEvent(raw: Buffer) {
  let event;
  try {
    event = JSON.parse(raw.toString('utf8'));
  } catch {
    throw new AppError(400, 'Invalid event.');
  }
  const entity = event?.payload?.subscription?.entity;
  if (typeof event?.event !== 'string' || !Object.hasOwn(states, event.event)) return null;
  const status = states[event.event];
  if (
    !Number.isSafeInteger(event.created_at) ||
    typeof entity?.id !== 'string' ||
    (status === 'active' && !Number.isSafeInteger(entity.current_end))
  )
    throw new AppError(400, 'Incomplete subscription event.');
  return {
    providerId: entity.id,
    status,
    eventTime: event.created_at,
    currentPeriodEnd: new Date((entity.current_end || 0) * 1000),
  };
}
