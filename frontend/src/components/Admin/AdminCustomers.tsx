'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminRequest } from '@/lib/admin';

type Patient = {
  id: number;
  patient_uid?: string;
  first_name?: string;
  last_name?: string;
  date_of_birth?: string | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  registration_date?: string | null;
  status?: string;
  created_at?: string;
  updated_at?: string;
};

type AdminListResponse<T> = { items?: T[]; total?: number; pages?: number; page?: number; perPage?: number; message?: string };

type Props = { token: string };

export default function AdminCustomers({ token }: Props) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<{ patient: Patient; appointments: any[]; prescriptions: any[]; invoices: any[] } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminRequest<AdminListResponse<Patient>>(`${token}`, `/patients?search=${encodeURIComponent(search)}&status=&page=${page}&perPage=20`);
      if (result.ok) {
        setItems(result.data.items ?? []);
        setTotal(result.data.total ?? 0);
        setPages(result.data.pages ?? 1);
      } else {
        setError(result.data?.message ?? 'Unable to load customers.');
      }
    } catch {
      setError('Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [token, search, page]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadDetail = async (id: number) => {
    setSelectedId(id);
    setDetailLoading(true);
    try {
      const result = await adminRequest<{ patient: Patient; appointments: any[]; prescriptions: any[]; invoices: any[] }>(`${token}`, `/patients/${id}`);
      if (result.ok) setDetail(result.data);
      else setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const patientName = (patient: Patient) => `${patient.first_name ?? ''} ${patient.last_name ?? ''}`.trim();

  return (
    <section className="admin__section">
      <div className="admin__section-head">
        <div>
          <h2 className="section__title">Customers</h2>
          <p className="section__lead">Search patient profiles and open a complete history.</p>
        </div>
        <div className="admin__filters">
          <input className="admin__input" type="search" placeholder="Search name, phone, email, ID…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
          <button className="btn btn--outline" onClick={() => void loadList()}>Refresh</button>
        </div>
      </div>

      {error ? <p className="form-message form-message--error">{error}</p> : null}

      <div className="admin__grid-2">
        <div className="admin__card admin__table-wrap">
          <table className="admin__table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>ID</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((patient) => (
                <tr key={patient.id} className={selectedId === patient.id ? 'admin__row--selected' : ''} onClick={() => void loadDetail(patient.id)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') void loadDetail(patient.id); }}>

                  <td>
                    <div>{patientName(patient) || '—'}</div>
                    <div className="admin__muted">{patient.email ?? patient.phone ?? ''}</div>
                  </td>
                  <td>{patient.patient_uid ?? `ID ${patient.id}`}</td>
                  <td><span className="admin__badge admin__badge--active">{patient.status ?? 'active'}</span></td>
                </tr>
              ))}
              {!items.length ? (
                <tr><td colSpan={3} className="admin__empty">No customers found.</td></tr>
              ) : null}
            </tbody>
          </table>
          <div className="admin__pager">
            <span>{total} customer(s)</span>
            <div>
              <button className="btn btn--outline btn--sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
              <button className="btn btn--outline btn--sm" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          </div>
        </div>

        <div className="admin__card">
          <h3 className="admin__card-title">Profile</h3>
          {detailLoading ? <p className="admin__empty">Loading customer…</p> : null}
          {!detailLoading && !detail ? <p className="admin__empty">Select a customer to view their full profile.</p> : null}
          {detail?.patient ? (
            <div className="admin__profile">
              <dl className="admin__facts">
                <div><dt>Name</dt><dd>{`${detail.patient.first_name ?? ''} ${detail.patient.last_name ?? ''}`.trim()}</dd></div>
                <div><dt>Patient ID</dt><dd>{detail.patient.patient_uid ?? detail.patient.id}</dd></div>
                <div><dt>Email</dt><dd>{detail.patient.email ?? '—'}</dd></div>
                <div><dt>Phone</dt><dd>{detail.patient.phone ?? '—'}</dd></div>
                <div><dt>Date of birth</dt><dd>{detail.patient.date_of_birth ?? '—'}</dd></div>
                <div><dt>Gender</dt><dd>{detail.patient.gender ?? '—'}</dd></div>
                <div><dt>Status</dt><dd>{detail.patient.status ?? 'active'}</dd></div>
              </dl>

              <h4 className="admin__card-sub">Appointments history</h4>
              <div className="admin__list">
                {(detail.appointments ?? []).slice(0, 10).map((appointment) => (
                  <div key={String(appointment.id)} className="admin__list-row">
                    <span>{String(appointment.appointment_date ?? '')} {String(appointment.start_time ?? '')}</span>
                    <span>{String(appointment.status ?? '')}</span>
                  </div>
                ))}
                {!detail.appointments?.length ? <p className="admin__empty">No appointments on record.</p> : null}
              </div>

              <h4 className="admin__card-sub">Prescriptions</h4>
              <div className="admin__list">
                {(detail.prescriptions ?? []).slice(0, 10).map((prescription) => (
                  <div key={String(prescription.id)} className="admin__list-row">
                    <span>{String(prescription.prescription_number ?? '')}</span>
                    <span>{String(prescription.status ?? '')} · v{String(prescription.version ?? 1)}</span>
                  </div>
                ))}
                {!detail.prescriptions?.length ? <p className="admin__empty">No prescriptions on record.</p> : null}
              </div>

              <h4 className="admin__card-sub">Invoices</h4>
              <div className="admin__list">
                {(detail.invoices ?? []).slice(0, 10).map((invoice) => (
                  <div key={String(invoice.id)} className="admin__list-row">
                    <span>{String(invoice.invoice_number ?? '')}</span>
                    <span>{String(invoice.payment_status ?? '')} · balance {String(invoice.balance_amount ?? 0)}</span>
                  </div>
                ))}
                {!detail.invoices?.length ? <p className="admin__empty">No invoices on record.</p> : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}