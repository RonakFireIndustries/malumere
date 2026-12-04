'use client';

import { useState, type FormEvent } from 'react';

const WP_ORIGIN = process.env.WP_ORIGIN ?? 'http://localhost/malumere';

const subjects = [
  'Consultation',
  'Acne / Acne Scars',
  'Pigmentation',
  'Hair Loss',
  'Laser Hair Reduction',
  'Injectables',
  'Others',
];

export default function ContactForm() {
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus('sending');
    setMessage('');

    try {
      const response = await fetch(`${WP_ORIGIN}/api/contact/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.get('name'),
          phone: data.get('phone'),
          email: data.get('email'),
          subject: data.get('subject'),
          message: data.get('message'),
          website: data.get('website'),
        }),
      });
      const result = (await response.json()) as { success?: boolean; message?: string };
      if (!response.ok || result.success === false) {
        throw new Error(result.message || 'Unable to send your message. Please try again.');
      }
      setStatus('success');
      setMessage(result.message || 'Thank you — we will be in touch shortly.');
      form.reset();
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'Unable to send your message. Please try again.');
    }
  };

  return (
    <form className="ml-contact-form" method="post" onSubmit={onSubmit} noValidate>
      <div
        className={`form-message${message ? ' is-visible' : ''}`}
        role="status"
        data-form-message
        data-status={status}
      >
        {message}
      </div>

      <div className="form-row">
        <div className="form-field">
          <label htmlFor="cf-name">Name <span aria-hidden="true">*</span></label>
          <input type="text" id="cf-name" name="name" autoComplete="name" required />
        </div>
        <div className="form-field">
          <label htmlFor="cf-phone">Phone <span aria-hidden="true">*</span></label>
          <input type="tel" id="cf-phone" name="phone" autoComplete="tel" required />
        </div>
      </div>

      <div className="form-row">
        <div className="form-field">
          <label htmlFor="cf-email">Email <span aria-hidden="true">*</span></label>
          <input type="email" id="cf-email" name="email" autoComplete="email" required />
        </div>
        <div className="form-field">
          <label htmlFor="cf-subject">How can we help? <span aria-hidden="true">*</span></label>
          <select name="subject" id="cf-subject" required defaultValue="">
            <option value="" disabled>Select an option</option>
            {subjects.map((subject) => (
              <option key={subject} value={subject}>{subject}</option>
            ))}
          </select>
        </div>
      </div>

      <div data-reveal="fade">
        <div className="form-field">
          <label htmlFor="cf-message">Message (optional)</label>
          <textarea id="cf-message" name="message" rows={6} />
        </div>
      </div>

      <p className="hp-field" aria-hidden="true">
        <label htmlFor="cf-website">Leave this field empty</label>
        <input type="text" id="cf-website" name="website" tabIndex={-1} autoComplete="off" />
      </p>

      <button type="submit" className="btn btn--primary" data-submit disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : 'Send message'}
      </button>
      <p className="form-note">Your details are used only to respond to your enquiry.</p>
    </form>
  );
}
