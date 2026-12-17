'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';

type BookingConfig = {
  bookingNonce: string;
  restNonce: string;
  treatments: Array<{
    id: number;
    name: string;
    category: string;
    duration: number;
    short_desc: string;
  }>;
  consultationTypes: Array<{ key: string; label: string; desc?: string }>;
  consultationFee: number;
  consultationFeeLabel: string;
  currency: string;
  clinicName: string;
  gatewayEnabled: boolean;
  gmtOffsetSeconds: number;
  now: string;
};

type DateOption = { date: string; open: string; close: string };
type Slot = { time: string; end: string; duration: number };
type Consultation = {
  fee: number;
  currency: string;
  invoice_id: number;
  pay_nonce: string;
  gateway_enabled: boolean;
  payable: boolean;
  fee_label?: string;
};
type Appointment = {
  booking_reference?: string;
  consultation?: Consultation;
};

type Patient = {
  first_name: string;
  last_name: string;
  patient_email: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  patient_message: string;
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

const emptyPatient: Patient = {
  first_name: '',
  last_name: '',
  patient_email: '',
  phone: '',
  date_of_birth: '',
  gender: '',
  patient_message: '',
};

const stepLabels = ['Consultation type', 'Date', 'Time', 'Your details', 'Review & confirm', 'Confirmed'];

function newIdempotency() {
  return `${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  const response = await fetch(url, init);
  const text = await response.text();
  let data: T;
  try {
    data = text ? (JSON.parse(text) as T) : ({} as T);
  } catch {
    data = {} as T;
  }
  return { ok: response.ok, status: response.status, data };
}

function errorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== 'object') return fallback;
  const envelope = data as { data?: { message?: string; errors?: Record<string, string> }; message?: string };
  const errors = envelope.data?.errors;
  if (errors && Object.keys(errors).length) return Object.values(errors)[0] ?? fallback;
  return envelope.data?.message ?? envelope.message ?? fallback;
}

function clinicNowString(gmtOffsetSeconds: number): string {
  const shifted = new Date(Date.now() + gmtOffsetSeconds * 1000);
  const y = shifted.getUTCFullYear();
  const mo = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const h = String(shifted.getUTCHours()).padStart(2, '0');
  const mi = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${y}-${mo}-${d} ${h}:${mi}`;
}

function isPast(date: string, time: string, gmtOffsetSeconds: number): boolean {
  const now = clinicNowString(gmtOffsetSeconds);
  return `${date} ${time}` < now.slice(0, 16);
}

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

export default function BookingWidget() {
  const [config, setConfig] = useState<BookingConfig | null>(null);
  const [configError, setConfigError] = useState('');
  const [step, setStep] = useState(0);
  const [consultationType, setConsultationType] = useState('new_consultation');
  const [treatmentId, setTreatmentId] = useState(0);
  const [dates, setDates] = useState<DateOption[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [end, setEnd] = useState('');
  const [patient, setPatient] = useState<Patient>(emptyPatient);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [booking, setBooking] = useState<Appointment | null>(null);
  const [idempotency, setIdempotency] = useState('');
  const [paying, setPaying] = useState(false);
  const [payStatus, setPayStatus] = useState('');

  useEffect(() => {
    setIdempotency(newIdempotency());
    void api<BookingConfig>('/api/config/').then(({ ok, data }) => {
      if (!ok) {
        setConfigError('Online booking is not available right now. Please contact the clinic directly.');
        return;
      }
      setConfig(data);
      const requested = Number(new URLSearchParams(window.location.search).get('treatment') ?? 0);
      if (requested && data.treatments?.some((item) => item.id === requested)) {
        setTreatmentId(requested);
      }
    }).catch(() => {
      setConfigError('Online booking is not available right now. Please contact the clinic directly.');
    });
  }, []);

  const consultation = useMemo(() => {
    if (!config) return null;
    return config.consultationTypes.find((item) => item.key === consultationType) ?? null;
  }, [config, consultationType]);

  const treatment = useMemo(
    () => config?.treatments.find((item) => item.id === treatmentId) ?? null,
    [config, treatmentId],
  );

  const consultLabel = consultation?.label ?? 'New consultation';

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const loadDates = async () => {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      // Pass treatment_id so availability reflects the selected treatment's duration.
      const params = new URLSearchParams();
      if (treatmentId) params.set('treatment_id', String(treatmentId));
      const qs = params.toString();
      const result = await api<{ data?: { dates?: DateOption[] } }>(`/api/wp/appointments/availability/${qs ? `?${qs}` : ''}`);
      if (!result.ok) {
        setNotice(errorMessage(result.data, 'Something went wrong. Please try again.'));
        return;
      }
      const nextDates = result.data.data?.dates ?? [];
      setDates(nextDates);
      setStep(1);
      if (!nextDates.length) {
        setNotice('No appointment slots are available in the coming days. Please contact the clinic.');
      }
    } catch {
      setNotice('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const chooseDate = async (selected: string) => {
    setDate(selected);
    setTime('');
    setEnd('');
    setSlots([]);
    setBusy(true);
    setNotice('');
    try {
      const params = new URLSearchParams({ date: selected, treatment_id: String(treatmentId) });
      const result = await api<{ data?: { slots?: Slot[] } }>(`/api/wp/appointments/availability/?${params}`);
      if (!result.ok) {
        setNotice(errorMessage(result.data, 'Something went wrong. Please try again.'));
        return;
      }
      const nextSlots = result.data.data?.slots ?? [];
      setSlots(nextSlots);
      setStep(2);
      if (!nextSlots.length) {
        setNotice('No free slots on this day. Please pick another date.');
      }
    } catch {
      setNotice('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const chooseTime = (slot: Slot) => {
    setTime(slot.time);
    setEnd(slot.end || slot.time);
    setStep(3);
  };

  const validateDetails = () => {
    const next: Record<string, string> = {};
    if (!patient.first_name.trim()) next.first_name = 'This field is required.';
    if (!patient.last_name.trim()) next.last_name = 'This field is required.';
    if (!patient.phone.trim()) next.phone = 'This field is required.';
    if (!patient.patient_email.trim()) next.patient_email = 'This field is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patient.patient_email.trim())) {
      next.patient_email = 'Please enter a valid email address.';
    }
    if (!consent) next.consent = 'Please confirm you agree to be contacted.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!config || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const result = await api<{ data?: Appointment }>('/api/wp/appointments/book/', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-wp-nonce': config.restNonce,
        },
        body: JSON.stringify({
          _nonce: config.bookingNonce,
          first_name: patient.first_name.trim(),
          last_name: patient.last_name.trim(),
          patient_email: patient.patient_email.trim(),
          phone: patient.phone.trim(),
          date_of_birth: patient.date_of_birth,
          gender: patient.gender === 'prefer_not_to_say' ? 'other' : patient.gender,
          patient_message: patient.patient_message,
          notes: '',
          treatment_id: treatmentId,
          doctor_id: 0,
          date,
          time,
          appointment_type: consultationType,
          ml_website: '',
          idempotency_key: idempotency,
        }),
      });

      if (result.ok && result.status === 201 && result.data.data) {
        setBooking(result.data.data);
        setStep(5);
      } else {
        const message = errorMessage(result.data, 'Something went wrong. Please try again.');
        setNotice(message);
        const code = (result.data as { data?: { code?: string } })?.data?.code;
        if (code === 'ml_appointment_conflict') {
          // Slot was taken while the user was filling the form; refresh availability.
          setTime('');
          setEnd('');
          setStep(2);
          if (date) void chooseDate(date);
        } else {
          // Keep details so the user can correct/retry without losing input.
          setStep(3);
        }
      }
    } catch {
      setNotice('Something went wrong. Please try again.');
      setStep(3);
    } finally {
      setBusy(false);
    }
  };

  const pay = async () => {
    const info = booking?.consultation;
    if (!info?.payable || paying) return;
    setPaying(true);
    setPayStatus('');
    try {
      const orderResult = await api<{
        data?: { order_id: string; amount: number; currency: string; key_id: string };
      }>('/api/wp/appointments/book/payment-order/', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ invoice_id: info.invoice_id, pay_nonce: info.pay_nonce }),
      });

      const order = orderResult.data.data;
      if (!orderResult.ok || !order?.order_id) {
        setPayStatus(errorMessage(orderResult.data, 'Online payment is not available right now.'));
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
        name: config?.clinicName || 'Ma Lumière Clinic',
        description: 'Consultation fee',
        order_id: order.order_id,
        handler: (payment: RazorpayResponse) => {
          void api(`/api/wp/invoices/${info.invoice_id}/razorpay-verify/`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: payment.razorpay_order_id,
              razorpay_payment_id: payment.razorpay_payment_id,
              razorpay_signature: payment.razorpay_signature,
              captured_amount: Math.round(Number(order.amount) * 100),
              captured_currency: order.currency,
            }),
          }).then((verified) => {
            if (verified.ok) {
              setPayStatus('Payment received. Thank you!');
              setBooking((current) =>
                current?.consultation
                  ? { ...current, consultation: { ...current.consultation, payable: false, fee: 0 } }
                  : current,
              );
            } else {
              setPayStatus(
                `The payment could not be verified. Payment ID: ${payment.razorpay_payment_id}. Please contact the clinic before retrying.`,
              );
            }
            setPaying(false);
          }).catch(() => {
            setPayStatus(
              `The payment could not be verified. Payment ID: ${payment.razorpay_payment_id}. Please contact the clinic before retrying.`,
            );
            setPaying(false);
          });
        },
        modal: {
          ondismiss: () => {
            setPaying(false);
            setPayStatus('Payment was cancelled. Your appointment is still confirmed.');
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

  const reset = () => {
    setStep(0);
    setConsultationType('new_consultation');
    setTreatmentId(0);
    setDates([]);
    setSlots([]);
    setDate('');
    setTime('');
    setEnd('');
    setPatient(emptyPatient);
    setConsent(false);
    setErrors({});
    setNotice('');
    setBooking(null);
    setPayStatus('');
    setIdempotency(newIdempotency());
  };

  const renderStepper = () => (
    <ol className="ml-booking__steps" aria-label="Booking steps">
      {stepLabels.map((label, index) => (
        <li
          key={label}
          className={`ml-booking__step ml-booking__step--${label.toLowerCase().replace(/[^a-z]+/g, '-')}${
            index === step ? ' ml-booking__step--active' : index < step ? ' ml-booking__step--done' : ''
          }`}
          data-step={index}
        >
          <span className="ml-booking__step-num">{index + 1}</span>
          <span className="ml-booking__step-label">{label}</span>
        </li>
      ))}
    </ol>
  );

  const nav = (options: { back?: boolean; next?: boolean }) => (
    <div className="ml-booking__nav">
      {options.back ? (
        <button
          type="button"
          className="ml-booking__btn-back"
          onClick={() => setStep(Math.max(0, step - 1))}
        >
          Back
        </button>
      ) : (
        <span />
      )}
      {options.next && (
        <button type="button" className="ml-booking__btn-primary" disabled={busy} onClick={() => void loadDates()}>
          {busy ? 'Loading…' : 'Continue'}
        </button>
      )}
    </div>
  );

  const calendarHref = useMemo(() => {
    if (!date || !time || !config) return '#';
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    const duration = treatment?.duration ?? 30;
    const localStart = Date.UTC(year, month - 1, day, hour, minute);
    const start = new Date(localStart - config.gmtOffsetSeconds * 1000);
    const finish = new Date(start.getTime() + duration * 60_000);
    const format = (value: Date) => value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `Consultation – ${consultLabel}`,
      dates: `${format(start)}/${format(finish)}`,
      details: `Appointment ${booking?.booking_reference ?? ''} with Ma Lumière Clinic.`,
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }, [booking, config, consultLabel, date, time, treatment]);

  const renderBody = () => {
    if (configError) return <p className="ml-booking__empty">{configError}</p>;
    if (!config) return <p className="ml-booking__loading">Loading booking form…</p>;

    if (step === 0) {
      return (
        <>
          <h3>Consultation type</h3>
          <p className="ml-booking__intro">Choose how you wish to book.</p>
          <div className="ml-booking__treatments">
            {config.consultationTypes.map((item) => (
              <button
                type="button"
                key={item.key}
                className={`ml-booking__treatment${item.key === consultationType ? ' ml-booking__treatment--selected' : ''}`}
                onClick={() => setConsultationType(item.key)}
                role="radio"
                aria-checked={item.key === consultationType}
              >
                <span className="ml-booking__treatment-body">
                  <span className="ml-booking__treatment-name">{item.label}</span>
                  {item.desc && <span className="ml-booking__treatment-desc">{item.desc}</span>}
                  <span className="ml-booking__treatment-cta">Select →</span>
                </span>
              </button>
            ))}
          </div>
          <h3 className="ml-booking__subtitle">Treatment of interest</h3>
          <div className="ml-booking__treatments">
            <button
              type="button"
              className={`ml-booking__treatment${treatmentId === 0 ? ' ml-booking__treatment--selected' : ''}`}
              onClick={() => setTreatmentId(0)}
              role="radio"
              aria-checked={treatmentId === 0}
            >
              <span className="ml-booking__treatment-body">
                <span className="ml-booking__treatment-name">General consultation</span>
                <span className="ml-booking__treatment-desc">Not sure yet — discuss your concerns at the visit.</span>
              </span>
            </button>
            {config.treatments.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`ml-booking__treatment${item.id === treatmentId ? ' ml-booking__treatment--selected' : ''}`}
                onClick={() => setTreatmentId(item.id)}
                role="radio"
                aria-checked={item.id === treatmentId}
              >
                <span className="ml-booking__treatment-body">
                  <span className="ml-booking__treatment-name">{item.name}</span>
                  {item.short_desc && <span className="ml-booking__treatment-desc">{item.short_desc}</span>}
                  <span className="ml-booking__treatment-meta">{item.duration} min</span>
                </span>
              </button>
            ))}
          </div>
          {nav({ next: true })}
        </>
      );
    }

    if (step === 1) {
      return (
        <>
          <h3>Date</h3>
          <p className="ml-booking__hint">{consultLabel}</p>
          {dates.length === 0 ? (
            <p className="ml-booking__empty">
              No appointment slots are available in the coming days. Please contact the clinic.
            </p>
          ) : (
            <div className="ml-booking__dates">
              {dates.map((option) => {
                const [year, month, day] = option.date.split('-').map(Number);
                return (
                  <button
                    type="button"
                    key={option.date}
                    disabled={busy}
                    className={`ml-booking__choice${option.date === date ? ' ml-booking__choice--selected' : ''}${busy ? ' ml-booking__choice--disabled' : ''}`}
                    onClick={() => void chooseDate(option.date)}
                  >
                    <span className="ml-booking__choice-value">
                      {dayNames[new Date(year, month - 1, day).getDay()]} {day}
                    </span>
                    <span className="ml-booking__choice-meta">
                      {monthNames[month - 1]} · {option.open}–{option.close}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {nav({ back: true })}
        </>
      );
    }

    if (step === 2) {
      return (
        <>
          <h3>Time</h3>
          <p className="ml-booking__hint">{consultLabel} · {date}</p>
          {slots.length === 0 ? (
            <p className="ml-booking__empty">No free slots on this day. Please pick another date.</p>
          ) : (
            <div className="ml-booking__times">
              {slots.map((slot) => {
                const past = isPast(date, slot.time, config.gmtOffsetSeconds ?? 0);
                return (
                  <button
                    type="button"
                    key={slot.time}
                    disabled={past || busy}
                    className={`ml-booking__choice${slot.time === time ? ' ml-booking__choice--selected' : ''}${past || busy ? ' ml-booking__choice--disabled' : ''}`}
                    onClick={() => chooseTime(slot)}
                  >
                    <span className="ml-booking__choice-value">{slot.time}</span>
                    <span className="ml-booking__choice-meta">{slot.end}</span>
                  </button>
                );
              })}
            </div>
          )}
          {nav({ back: true })}
        </>
      );
    }

    if (step === 3) {
      const field = (
        name: keyof Patient,
        label: string,
        type = 'text',
        required = false,
      ) => (
        <div className="ml-booking__field">
          <label htmlFor={`ml-field-${name}`}>{label}{required ? ' *' : ''}</label>
          <input
            id={`ml-field-${name}`}
            type={type}
            value={patient[name]}
            required={required}
            onChange={(event) =>
              setPatient((current) => ({ ...current, [name]: event.target.value }))
            }
          />
          {errors[name] && <span className="ml-booking__field-error">{errors[name]}</span>}
        </div>
      );

      return (
        <>
          <h3>Your details</h3>
          <p className="ml-booking__hint">{consultLabel} · {date} · {time}</p>
          <form
            className="ml-booking__form"
            noValidate
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              if (validateDetails()) setStep(4);
            }}
          >
            <input
              className="ml-booking__hp"
              type="text"
              name="ml_website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              defaultValue=""
            />
            {field('first_name', 'First name', 'text', true)}
            {field('last_name', 'Last name', 'text', true)}
            {field('patient_email', 'Email', 'email', true)}
            {field('phone', 'Phone', 'tel', true)}
            {field('date_of_birth', 'Date of birth (optional)', 'date')}
            <div className="ml-booking__field">
              <label htmlFor="ml-field-gender">Gender (optional)</label>
              <select
                id="ml-field-gender"
                value={patient.gender}
                onChange={(event) => setPatient((current) => ({ ...current, gender: event.target.value }))}
              >
                <option value="">—</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
            <div className="ml-booking__field ml-booking__field--full">
              <label htmlFor="ml-field-message">Brief reason for the consultation (optional)</label>
              <textarea
                id="ml-field-message"
                rows={3}
                value={patient.patient_message}
                onChange={(event) =>
                  setPatient((current) => ({ ...current, patient_message: event.target.value }))
                }
              />
            </div>
            <div className="ml-booking__field ml-booking__field--full">
              <label className="ml-booking__consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                />
                <span>I agree to be contacted about my appointment.</span>
              </label>
              {errors.consent && <span className="ml-booking__field-error">{errors.consent}</span>}
            </div>
          </form>
          <div className="ml-booking__nav">
            <button type="button" className="ml-booking__btn-back" onClick={() => setStep(2)}>Back</button>
            <button
              type="button"
              className="ml-booking__btn-primary"
              onClick={() => { if (validateDetails()) setStep(4); }}
            >
              Continue
            </button>
          </div>
        </>
      );
    }

    if (step === 4) {
      const rows: Array<[string, string, number]> = [
        ['Consultation type', consultLabel, 0],
        ['Date', date, 1],
        ['Time', end && end !== time ? `${time}–${end}` : time, 2],
        ['First name', patient.first_name, 3],
        ['Last name', patient.last_name, 3],
        ['Email', patient.patient_email, 3],
        ['Phone', patient.phone, 3],
        ['Date of birth', patient.date_of_birth || '—', 3],
      ];
      return (
        <>
          <h3>Review &amp; confirm</h3>
          <div className="ml-booking__summary">
            {rows.map(([label, value, target]) => (
              <div className="ml-booking__summary-row" key={label}>
                <span className="ml-booking__summary-key">{label}</span>
                <span className="ml-booking__summary--right">
                  <span className="ml-booking__summary-value">{value}</span>
                  <button type="button" className="ml-booking__summary-change" onClick={() => setStep(target)}>
                    Change
                  </button>
                </span>
              </div>
            ))}
          </div>
          {config.consultationFee > 0 && (
            <div className="ml-booking__fee ml-booking__fee--review">
              <div className="ml-booking__summary-row">
                <span className="ml-booking__summary-key">Consultation fee</span>
                <span className="ml-booking__summary-value">{config.consultationFeeLabel}</span>
              </div>
              <p className="ml-booking__hint">
                Online payment is optional — your appointment is confirmed.
              </p>
            </div>
          )}
          <button
            type="button"
            className="ml-booking__submit"
            disabled={busy}
            onClick={() => void submit()}
          >
            {busy ? 'Loading…' : 'Confirm my booking'}
          </button>
          {nav({ back: true })}
        </>
      );
    }

    const consultationInfo = booking?.consultation;
    return (
      <div className="ml-booking__success">
        <span className="ml-booking__check">✓</span>
        <h3>Booking confirmed</h3>
        <p>Consultation: {consultLabel}</p>
        <p>{date} at {time}</p>
        <p className="ml-booking__success-ref">Reference: {booking?.booking_reference ?? ''}</p>
        <div className="ml-booking__success-box">
          <div className="ml-booking__summary-row">
            <span className="ml-booking__summary-key">Date</span>
            <span className="ml-booking__summary-value">{date}</span>
          </div>
          <div className="ml-booking__summary-row">
            <span className="ml-booking__summary-key">Time</span>
            <span className="ml-booking__summary-value">{end ? `${time}–${end}` : time}</span>
          </div>
          <div className="ml-booking__summary-row">
            <span className="ml-booking__summary-key">Reference</span>
            <span className="ml-booking__summary-value">{booking?.booking_reference ?? '—'}</span>
          </div>
        </div>
        {consultationInfo && Number(consultationInfo.fee) > 0 && (
          <div className="ml-booking__fee">
            <div className="ml-booking__summary-row">
              <span className="ml-booking__summary-key">Consultation fee</span>
              <span className="ml-booking__summary-value ml-booking__fee-amount">
                {consultationInfo.fee_label ?? config.consultationFeeLabel}
              </span>
            </div>
            {consultationInfo.payable ? (
              <button
                type="button"
                className="ml-booking__btn ml-booking__btn--primary ml-booking__pay"
                disabled={paying}
                onClick={() => void pay()}
              >
                {paying ? 'Loading…' : 'Pay consultation fee'}
              </button>
            ) : (
              <p className="ml-booking__hint">
                {config.gatewayEnabled && consultationInfo.invoice_id
                  ? 'You can also pay this fee later at the clinic or from your patient portal.'
                  : 'Please pay this fee at the clinic.'}
              </p>
            )}
            <p className="ml-booking__pay-status" role="status" aria-live="polite">{payStatus}</p>
          </div>
        )}
        <div className="ml-booking__calendar">
          <a href={calendarHref} target="_blank" rel="noopener noreferrer">Add to Google Calendar</a>
        </div>
        <div className="ml-booking__actions">
          <a href="/" className="ml-booking__btn ml-booking__btn--ghost">Return to homepage</a>
          <button type="button" className="ml-booking__btn ml-booking__btn--primary" onClick={reset}>
            Book another appointment
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="ml-booking" id="ml-booking">
      <div className="ml-booking__inner">
        {renderStepper()}
        <div className="ml-booking__body" role="region" aria-live="polite" aria-busy={busy ? 'true' : 'false'}>
          {notice && <div className="ml-booking__alert ml-booking__alert--error">{notice}</div>}
          {renderBody()}
        </div>
      </div>
    </div>
  );
}
