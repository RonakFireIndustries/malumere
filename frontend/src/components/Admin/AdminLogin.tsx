'use client';

import { useState } from 'react';
import { adminLogin } from '@/lib/admin';

type Props = { onSuccess: (token: string) => void };

export default function AdminLogin({ onSuccess }: Props) {
  const [email, setEmail] = useState('admin');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await adminLogin(email, password);
      if (result.ok && result.data.token) {
        onSuccess(result.data.token);
        return;
      }
      setError(result.data?.message ?? 'Unable to sign in. Please check your credentials.');
    } catch {
      setError('Unable to reach the clinic services right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin admin--auth">
      <div className="admin__auth-card">
        <p className="eyebrow">Clinic operations</p>
        <h1 className="admin__auth-title">Ma Lumière Admin</h1>
        <p className="admin__auth-sub">Sign in to manage bookings, customers, prescriptions and invoices.</p>
        <form className="admin__auth-form" onSubmit={(event) => void submit(event)}>
          <div className="form-field">
            <label htmlFor="admin-email">Email</label>
            <input id="admin-email" name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>
          <div className="form-field">
            <label htmlFor="admin-password">Password</label>
            <input id="admin-password" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </div>
          {error ? <p className="form-message form-message--error admin__auth-error">{error}</p> : null}
          <button className="btn btn--primary admin__auth-submit" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}