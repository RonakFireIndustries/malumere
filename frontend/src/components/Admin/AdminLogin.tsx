'use client';

import { useEffect, useState } from 'react';
import { adminLogin } from '@/lib/admin';

type Props = { onSuccess: (token: string) => void; notice?: string };

export default function AdminLogin({ onSuccess, notice }: Props) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.body.classList.add('admin-login-body');
    return () => document.body.classList.remove('admin-login-body');
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await adminLogin(username, password);
      if (result.ok && result.data.token) {
        onSuccess(result.data.token);
        return;
      }
      setError(result.data?.message ?? 'Invalid username or password. Please try again.');
    } catch {
      setError('Unable to reach the clinic services right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="admin-auth">
      <section className="admin-auth__intro">
        <div className="admin-auth__brand">
          <span className="admin-auth__mark" aria-hidden="true">ML</span>
          <div>
            <p className="admin-auth__brand-name">Ma Lumière</p>
            <p className="admin-auth__brand-sub">Clinic Operations</p>
          </div>
        </div>
        <div className="admin-auth__intro-copy">
          <p className="admin-auth__eyebrow">Secure staff access</p>
          <h1 className="admin-auth__headline">Manage the clinic with clarity.</h1>
          <p className="admin-auth__description">Bookings, patients, prescriptions and payments in one focused workspace.</p>
        </div>
        <ul className="admin-auth__points">
          <li>Daily appointment overview</li>
          <li>Patient and prescription records</li>
          <li>Invoices and payment status</li>
        </ul>
      </section>

      <section className="admin-auth__access">
        <form className="admin-auth__card" onSubmit={(event) => void submit(event)}>
          <div className="admin-auth__card-head">
            <p className="admin-auth__eyebrow">Welcome back</p>
            <h2 className="admin-auth__title">Sign in to Admin</h2>
            <p className="admin-auth__sub">Use your clinic staff credentials to continue.</p>
          </div>

          {notice ? (
            <p className="admin-auth__notice" role="status">
              {notice}
            </p>
          ) : null}

          <div className="admin-auth__field">
            <label htmlFor="admin-username">Username</label>
            <input
              id="admin-username"
              name="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </div>

          <div className="admin-auth__field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error ? (
            <p className="admin-auth__error" role="alert" aria-live="polite">
              {error}
            </p>
          ) : null}

          <button className="admin-auth__submit" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="admin-auth__footnote">Access is limited to authorised clinic staff.</p>
        </form>
      </section>
    </main>
  );
}
