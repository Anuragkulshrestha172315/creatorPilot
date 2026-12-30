import { useState } from 'react';
import { useStudio } from '../../services/studioApi';
type Status = {
  enabled: boolean;
  plans: { plan: string; price: string }[];
  subscription?: { status: string; plan: string };
};
type Checkout = new (options: Record<string, unknown>) => { open: () => void };
declare global {
  interface Window {
    Razorpay?: Checkout;
  }
}
export default function TestBilling() {
  const { data, busy, status, act } = useStudio<Status>('billing');
  const [message, setMessage] = useState('');
  async function checkout(plan: string) {
    setMessage('');
    try {
      if (!window.Razorpay)
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => resolve();
          script.onerror = reject;
          document.head.append(script);
        });
      if (!window.Razorpay) throw Error();
      const options = await act('billing/subscriptions', 'POST', { plan });
      if (!options) return;
      new window.Razorpay({
        ...options,
        name: 'CreatorPilot · Test mode',
        handler: async (response: unknown) => {
          if (await act('billing/verify', 'POST', response))
            setMessage('Checkout verified. Reload after the subscription webhook arrives.');
        },
      }).open();
    } catch {
      setMessage('Test checkout could not open. Retry later.');
    }
  }
  if (!data?.enabled) return null;
  return (
    <article>
      <h2>Test subscription</h2>
      <p>No live payments. Access changes after the provider confirms the subscription.</p>
      {data.subscription && (
        <p>
          {data.subscription.plan} · {data.subscription.status}
        </p>
      )}
      {data.plans.map((p) => (
        <button key={p.plan} disabled={busy} onClick={() => checkout(p.plan)}>
          {p.plan} · {p.price}
        </button>
      ))}
      {status}
      <p role="status">{message}</p>
    </article>
  );
}
