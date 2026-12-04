'use client';

import { useEffect, useState, type FormEvent } from 'react';

const WP_ORIGIN = process.env.WP_ORIGIN ?? 'http://localhost/malumere';

type Session = {
  patient: { name: string; uid: string };
  html: string;
  portalNonce: string;
  clinicName?: string;
  payment: {
    invoiceId: number;
    amount: number;
    currency: string;
    label: string;
  } | null;
};

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type RazorpayInstance = {
  on: (event: string, callback: (response: { error?: { description?: string } }) => void) => void;
  open: () => void;
};
type RazorpayCtor = new (options: Record<string, unknown>) => RazorpayInstance;

const notices: Record<string, { message: string; error?: boolean }> = {
  ok: { message: 'Welcome back — you are signed in.' },
  sent: {
    message:
      'If a matching record exists, a sign-in link has been sent to that email address. It expires in 15 minutes.',
  },
  empty: {
    message: 'Please enter your phone number or the email address you gave the clinic.',
    error: true,
  },
  error: { message: 'That link could not be used. Please request a new one.', error: true },
  invalid: { message: 'That link is invalid or has expired. Please request a new one.', error: true },
};

function loadRazorpay(): Promise<RazorpayCtor | null> {
  const win = window as Window & { Razorpay?: RazorpayCtor };
  if (win.Razorpay) return Promise.resolve(win.Razorpay);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-ml-razorpay]');
    const script = existing ?? document.createElement('script');
    if (!existing) {
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.dataset.mlRazorpay = 'true';
      document.body.appendChild(script);
    }
    script.addEventListener('load', () => resolve(win.Razorpay ?? null));
    script.addEventListener('error', () => resolve(null));
  });
}

export default function PatientPortal() {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [flag, setFlag] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [messageError, setMessageError] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payStatus, setPayStatus] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('ml_portal');
    if (action) {
      const target = new URLSearchParams();
      for (const key of ['ml_portal', 't', 'kind', 'id']) {
        const value = params.get(key);
        if (value !== null) target.set(key, value);
      }
      window.location.replace(`/api/portal/action/?${target.toString()}`);
      return;
    }

    const loginFlag = params.get('ml_login');
    if (loginFlag && notices[loginFlag]) {
      setFlag(loginFlag);
    }

    void fetch('/api/portal/session/', { cache: 'no-store' })
      .then(async (response) => {
        if (response.status === 401) return null;
        if (!response.ok) throw new Error('unavailable');
        return (await response.json()) as Session;
      })
      .then(setSession)
      .catch(() => {
        setMessage('The patient portal is unavailable right now. Please try again later.');
        setMessageError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const requestLink = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSending(true);
    setMessage('');
    setMessageError(false);
    try {
      const response = await fetch('/api/portal/login/', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ email, phone }),
      });
      const result = (await response.json()) as { message?: string; success?: boolean };
      setMessage(result.message ?? 'Unable to request a sign-in link right now.');
      setMessageError(!response.ok || result.success === false);
    } catch {
      setMessage('Unable to request a sign-in link right now.');
      setMessageError(true);
    } finally {
      setSending(false);
    }
  };

  const pay = async () => {
    const payment = session?.payment;
    if (!payment || paying) return;
    setPaying(true);
    setPayStatus('');
    try {
      const orderResponse = await fetch(
        `/api/wp/portal/invoices/${payment.invoiceId}/razorpay-order/`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            accept: 'application/json',
            'x-ml-portal': session?.portalNonce ?? '',
          },
        },
      );
      const orderJson = (await orderResponse.json()) as {
        data?: { order_id: string; amount: number; currency: string; key_id: string; message?: string };
      };
      const order = orderJson.data;
      if (!orderResponse.ok || !order?.order_id) {
        setPayStatus(order?.message ?? 'Unable to start online payment right now.');
        setPaying(false);
        return;
      }

      const Razorpay = await loadRazorpay();
      if (!Razorpay) {
        setPayStatus('Online payment is not available right now. Please pay at the clinic.');
        setPaying(false);
        return;
      }

      const checkout = new Razorpay({
        key: order.key_id,
        amount: Math.round(Number(order.amount) * 100),
        currency: order.currency,
        name: session?.clinicName ?? 'Ma Lumière Clinic',
        description: 'Invoice payment',
        order_id: order.order_id,
        handler: (response: RazorpayResponse) => {
          void fetch(`/api/wp/invoices/${payment.invoiceId}/razorpay-verify/`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              captured_amount: Math.round(Number(order.amount) * 100),
              captured_currency: order.currency,
            }),
          }).then((verification) => {
            if (verification.ok) {
              window.location.reload();
              return;
            }
            setPayStatus(
              `The payment could not be verified. Payment ID: ${response.razorpay_payment_id}. Please contact the clinic before retrying.`,
            );
            setPaying(false);
          }).catch(() => {
            setPayStatus(
              `The payment could not be verified. Payment ID: ${response.razorpay_payment_id}. Please contact the clinic before retrying.`,
            );
            setPaying(false);
          });
        },
        modal: {
          ondismiss: () => {
            setPaying(false);
            setPayStatus('Payment was cancelled.');
          },
        },
      });
      checkout.on('payment.failed', (response) => {
        setPaying(false);
        setPayStatus(response.error?.description ?? 'The payment could not be completed.');
      });
      checkout.open();
    } catch {
      setPayStatus('The payment could not be completed. Please try again.');
      setPaying(false);
    }
  };

  if (loading) {
    return <p className="ml-portal__loading">Loading your portal…</p>;
  }

  if (session) {
    return (
      <>
        <div dangerouslySetInnerHTML={{ __html: session.html }} />
        {session.payment && (
          <section className="ml-portal__section">
            <h3>Pay outstanding invoice</h3>
            <p className="ml-portal__pay">
              <button
                type="button"
                className="button button-primary"
                disabled={paying}
                onClick={() => void pay()}
              >
                {paying ? 'Loading…' : 'Pay online (Razorpay)'}
              </button>
              <span className="ml-portal__pay-amount">{session.payment.label}</span>
            </p>
            <p className="ml-portal__pay-status" role="status" aria-live="polite">{payStatus}</p>
          </section>
        )}
      </>
    );
  }

  const activeNotice = flag ? notices[flag] : null;

  return (
    <div className="ml-portal">
      {(activeNotice || message) && (
        <p
          className={`ml-portal-notice${activeNotice?.error || messageError ? ' ml-portal-notice--error' : ''}${!activeNotice?.error && !messageError ? ' ml-portal-notice--ok' : ''}`}
        >
          {activeNotice?.message ?? message}
        </p>
      )}
      <h2 className="ml-portal__title">Patient portal sign-in</h2>
      <p className="ml-portal__intro">
        Enter the phone number or email address you provided at the clinic. We will email you a one-time
        sign-in link.
      </p>
      <form className="ml-portal__form" onSubmit={(event) => void requestLink(event)}>
        <p>
          <label>
            Email address
            <br />
            <input type="email" value={email} autoComplete="email" onChange={(event) => setEmail(event.target.value)} />
          </label>
        </p>
        <p>
          <label>
            Phone number
            <br />
            <input type="tel" value={phone} autoComplete="tel" onChange={(event) => setPhone(event.target.value)} />
          </label>
        </p>
        <p>
          <button type="submit" className="button" disabled={sending}>
            {sending ? 'Sending…' : 'Email me a sign-in link'}
          </button>
        </p>
      </form>
    </div>
  );
}
