'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminRequest } from '@/lib/admin';

type AdminAppointment = {
  id: number;
  booking_reference?: string;
  patient_id: number;
  p_first_name?: string;
  p_last_name?: string;
  p_uid?: string;
  p_email?: string;
  p_phone?: string;
  doctor_user_id?: number | null;
  treatment_id?: number | null;
  t_name?: string | null;
  t_duration?: number | null;
  appointment_date: string;
  start_time: string;
  end_time?: string | null;
  status: string;
  appointment_type?: string;
  notes?: string | null;
  source?: string;
  patient_message?: string | null;
  confirmation_sent?: number;
  created_at?: string;
  updated_at?: string;
};

type AdminListResponse = {
  items?: AdminAppointment[];
  total?: number;
  pages?: number;
  page?: number;
  perPage?: number;
  message?: string;
};

const STATUS_OPTIONS = ['pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'rescheduled', 'no_show'];

type Props = { token: string };

export default function AdminAppointments({ token }: Props) {
  const [items, setItems] = useState<AdminAppointment[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminRequest<AdminListResponse>(token, `/appointments?status=${encodeURIComponent(status)}&patientId=&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&page=${page}&perPage=20`);
      if (result.ok) {
        setItems(result.data.data.items ?? []);
        setTotal(result.data.data.total ?? 0);
        setPages(result.data.data.pages ?? 1);
      } else {
        setError(result.data.data?.message ?? 'Unable to load appointments.');
      }
    } catch {
      setError('Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [token, status, from, to, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const setStatusFor = async (appointment: AdminAppointment, nextStatus: string) => {
    const result = await adminRequest<{ appointment?: AdminAppointment }>(token, `/appointments/${appointment.id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (result.ok) {
      await load();
    }
  };

  const patientName = (appointment: AdminAppointment) => `${appointment.p_first_name ?? ''} ${appointment.p_last_name ?? ''}`.trim();

  const actionsFor = (appointment: AdminAppointment) => {
    switch (appointment.status) {
      case 'pending':
        return (
          <>
            <button className="btn btn--primary btn--sm" onClick={() => void setStatusFor(appointment, 'confirmed')}>Confirm</button>
            <button className="btn btn--outline btn--sm" onClick={() => void setStatusFor(appointment, 'cancelled')}>Cancel</button>
          </>
        );
      case 'confirmed':
        return (
          <>

            <button className="btn btn--outline btn--sm" onClick={() => void setStatusFor(appointment, 'checked_in')}>Check in</button>
            <button className="btn btn--primary btn--sm" onClick={() => void setStatusFor(appointment, 'completed')}>Complete</button>
            <button className="btn btn--outline btn--sm" onClick={() => void setStatusFor(appointment, 'cancelled')}>Cancel</button>
          </>
        );
      case 'checked_in':
        return (
          <>

            <button className="btn btn--primary btn--sm" onClick={() => void setStatusFor(appointment, 'completed')}>Complete</button>
            <button className="btn btn--outline btn--sm" onClick={() => void setStatusFor(appointment, 'cancelled')}>Cancel</button>
            <button className="btn btn--outline btn--sm" onClick={() => void setStatusFor(appointment, 'no_show')}>No-show</button>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <section className="admin__section">
      <div className="admin__section-head">
        <div>
          <h2 className="section__title">Bookings</h2>
          <p className="section__lead">Upcoming and recent appointments. Change status to manage the clinic schedule.</p>
        </div>
        <div className="admin__filters">
          <select className="admin__select" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} aria-label="Filter by status">
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>{option.replace('_', ' ')}</option>
            ))}
          </select>
          <input className="admin__input" type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} aria-label="From date" />
          <input className="admin__input" type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} aria-label="To date" />
          <button className="btn btn--outline" onClick={() => void load()}>Refresh</button>
        </div>
      </div>

      {error ? <p className="form-message form-message--error">{error}</p> : null}
      {loading ? <p className="admin__empty">Loading appointments…</p> : null}

      {!loading && !error ? (
        <div className="admin__card admin__table-wrap">
          <table className="admin__table">
            <thead>
              <tr>
                <th>Booking</th>
                <th>Patient</th>
                <th>Date</th>
                <th>Time</th>
                <th>Treatment</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((appointment) => (
                <tr key={appointment.id}>
                  <td>{appointment.booking_reference ?? `ML-APT-${String(appointment.id).padStart(6, '0')}`}</td>
                  <td>
                    <div>{patientName(appointment) || '—'}</div>
                    <div className="admin__muted">{appointment.p_uid ?? `ID ${appointment.patient_id}`}</div>
                  </td>
                  <td>{appointment.appointment_date}</td>
                  <td>{appointment.start_time}{appointment.end_time ? ` – ${appointment.end_time}` : ''}</td>
                  <td>{appointment.t_name ?? '—'}</td>
                  <td>
                    <span className={`admin__badge admin__badge--${String(appointment.status).replace(/_/g, '-')}`}>{appointment.status.replace('_', ' ')}</span>
                  </td>
                  <td>
                    <div className="admin__actions">{actionsFor(appointment)}</div>
                  </td>
                </tr>
              ))}
              {!items.length ? (
                <tr>
                  <td colSpan={7} className="admin__empty">No appointments found.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
          <div className="admin__pager">
            <span>{total} appointment(s)</span>
            <div>
              <button className="btn btn--outline btn--sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
              <button className="btn btn--outline btn--sm" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}