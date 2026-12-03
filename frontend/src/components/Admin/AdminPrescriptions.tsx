'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminRequest } from '@/lib/admin';

type PrescriptionItem = {
  id?: number;
  medicine_name?: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  sort_order?: number;
};

type Prescription = {
  id: number;
  patient_id?: number;
  appointment_id?: number | null;
  prescription_date?: string;
  prescription_number?: string;
  status?: string;
  version?: number;
  diagnosis?: string | null;
  advice?: string | null;
  follow_up_date?: string | null;
  created_at?: string;
  updated_at?: string;
  p_first_name?: string;
  p_last_name?: string;
  p_uid?: string;
};

type AdminListResponse<T> = { items?: T[]; total?: number; pages?: number; page?: number; perPage?: number; message?: string };

type Props = { token: string };

const emptyItem: PrescriptionItem = { medicine_name: '', dosage: '', frequency: '', duration: '', sort_order: 0 };

export default function AdminPrescriptions({ token }: Props) {
  const [items, setItems] = useState<Prescription[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [patientIdFilter, setPatientIdFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    patient_id: 0,
    appointment_id: 0,
    prescription_date: '',
    status: 'final',
    version: 1,
    diagnosis: '',
    advice: '',
    follow_up_date: '',
    items: [emptyItem],
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminRequest<AdminListResponse<Prescription>>(`${token}`, `/prescriptions?patientId=${patientIdFilter}&page=1&perPage=50`);
      if (result.ok) {
        setItems(result.data.items ?? []);
        setTotal(result.data.total ?? 0);
        setPages(result.data.pages ?? 1);
      } else {
        setError(result.data?.message ?? 'Unable to load prescriptions.');
      }
    } catch {
      setError('Unable to load prescriptions.');
    } finally {
      setLoading(false);
    }
  }, [token, patientIdFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      patient_id: Number(patientIdFilter) || 0,
      appointment_id: 0,
      prescription_date: new Date().toISOString().slice(0, 10),
      status: 'final',
      version: 1,
      diagnosis: '',
      advice: '',
      follow_up_date: '',
      items: [emptyItem],
    });
    setFormOpen(true);
  };

  const openEdit = async (prescription: Prescription) => {
    setEditingId(prescription.id);
    const result = await adminRequest<{ data?: { prescription: Prescription; items?: PrescriptionItem[] } }>(token, `/prescriptions/${prescription.id}`);
    const detail = result.ok ? result.data.data : null;
    const source: Prescription = detail?.prescription ?? prescription;
    setForm({
      patient_id: Number(source.patient_id ?? 0) || 0,
      appointment_id: Number(source.appointment_id ?? 0) || 0,
      prescription_date: String(source.prescription_date ?? ''),
      status: String(source.status ?? 'final'),
      version: Number(source.version ?? 1) || 1,
      diagnosis: String(source.diagnosis ?? ''),
      advice: String(source.advice ?? ''),
      follow_up_date: String(source.follow_up_date ?? ''),
      items: (detail?.items ?? []).map((item) => ({
        ...emptyItem,
        medicine_name: String(item.medicine_name ?? ''),
        dosage: String(item.dosage ?? ''),
        frequency: String(item.frequency ?? ''),
        duration: String(item.duration ?? ''),
        sort_order: Number(item.sort_order ?? 0) || 0,
      })),
    });
    setFormOpen(true);
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const payload = {
        patient_id: Number(form.patient_id) || 0,
        appointment_id: Number(form.appointment_id) || 0,
        prescription_date: form.prescription_date,
        status: form.status,
        version: Number(form.version) || 1,
        diagnosis: form.diagnosis,
        advice: form.advice,
        follow_up_date: form.follow_up_date,
        items: form.items.filter((item) => item.medicine_name?.trim()).map((item, index) => ({
          medicine_name: String(item.medicine_name ?? '').trim(),
          dosage: String(item.dosage ?? '').trim(),
          frequency: String(item.frequency ?? '').trim(),
          duration: String(item.duration ?? '').trim(),
          sort_order: Number(item.sort_order ?? index) || 0,
        })),
      };
      const result = editingId
        ? await adminRequest<{ message?: string }>(token, `/prescriptions/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await adminRequest<{ message?: string }>(token, '/prescriptions', { method: 'POST', body: JSON.stringify(payload) });
      if (result.ok) {
        setFormOpen(false);
        setEditingId(null);
        await load();
      } else {
        setError(result.data?.message ?? 'Unable to save the prescription.');
      }
    } catch {
      setError('Unable to save the prescription.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    const result = await adminRequest(token, `/prescriptions/${id}`, { method: 'DELETE' });
    if (result.ok) {
      await load();
    }
  };

  const setItem = (index: number, patch: Partial<PrescriptionItem>) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    }));
  };

  return (
    <section className="admin__section">
      <div className="admin__section-head">
        <div>
          <h2 className="section__title">Prescriptions</h2>
          <p className="section__lead">Create, update and delete patient prescriptions.</p>
        </div>
        <div className="admin__filters">
          <input className="admin__input" type="number" placeholder="Patient ID" value={patientIdFilter} onChange={(event) => { setPatientIdFilter(event.target.value); }} />
          <button className="btn btn--primary" onClick={() => void openCreate()}>New prescription</button>
        </div>
      </div>

      {error ? <p className="form-message form-message--error">{error}</p> : null}
      {loading ? <p className="admin__empty">Loading prescriptions…</p> : null}

      {!loading ? (
        <div className="admin__card admin__table-wrap">
          <table className="admin__table">
            <thead>
              <tr>
                <th>Prescription</th>
                <th>Patient</th>
                <th>Date</th>
                <th>Status</th>
                <th>Version</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((prescription) => (
                <tr key={prescription.id}>
                  <td>{prescription.prescription_number ?? `ID ${prescription.id}`}</td>
                  <td>{`${prescription.p_first_name ?? ''} ${prescription.p_last_name ?? ''}`.trim()}{prescription.p_uid ? ` (${prescription.p_uid})` : ''}</td>
                  <td>{String(prescription.prescription_date ?? '')}</td>
                  <td><span className="admin__badge admin__badge--final">{String(prescription.status ?? '')}</span></td>
                  <td>{String(prescription.version ?? 1)}</td>
                  <td>
                    <div className="admin__actions">
                      <button className="btn btn--outline btn--sm" onClick={() => void openEdit(prescription)}>Edit</button>
                      <button className="btn btn--outline btn--sm" onClick={() => void remove(prescription.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!items.length ? <tr><td colSpan={6} className="admin__empty">No prescriptions found.</td></tr> : null}
            </tbody>
          </table>
          <div className="admin__pager">
            <span>{total} prescription(s)</span>
          </div>
        </div>
      ) : null}

      {formOpen ? (
        <div className="admin__modal" role="dialog" aria-modal="true">
          <div className="admin__modal-card">
            <h3 className="admin__card-title">{editingId ? `Edit prescription ${editingId}` : 'New prescription'}</h3>
            <div className="admin__form-grid">
              <label className="admin__field">
                <span>Patient</span>
                <input className="admin__input" type="number" value={form.patient_id || ''} onChange={(event) => setForm((current) => ({ ...current, patient_id: Number(event.target.value) || 0 }))} />
              </label>
              <label className="admin__field">
                <span>Appointment</span>
                <input className="admin__input" type="number" value={form.appointment_id || ''} onChange={(event) => setForm((current) => ({ ...current, appointment_id: Number(event.target.value) || 0 }))} />
              </label>
              <label className="admin__field">
                <span>Prescription date</span>
                <input className="admin__input" type="date" value={form.prescription_date} onChange={(event) => setForm((current) => ({ ...current, prescription_date: event.target.value }))} />
              </label>
              <label className="admin__field">
                <span>Status</span>
                <select className="admin__select" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>
                  {['draft', 'final', 'cancelled'].map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
              <label className="admin__field">
                <span>Follow-up date</span>
                <input className="admin__input" type="date" value={form.follow_up_date} onChange={(event) => setForm((current) => ({ ...current, follow_up_date: event.target.value }))} />
              </label>
            </div>

            <label className="admin__field">
              <span>Diagnosis</span>
              <textarea className="admin__input" rows={2} value={form.diagnosis} onChange={(event) => setForm((current) => ({ ...current, diagnosis: event.target.value }))} />
            </label>
            <label className="admin__field">
              <span>Advice</span>
              <textarea className="admin__input" rows={2} value={form.advice} onChange={(event) => setForm((current) => ({ ...current, advice: event.target.value }))} />
            </label>

            <div className="admin__items-head">
              <h4 className="admin__card-sub">Medicines</h4>
              <button className="btn btn--outline btn--sm" onClick={() => setForm((current) => ({ ...current, items: [...current.items, { ...emptyItem, sort_order: current.items.length }] }))}>Add medicine</button>
            </div>
            {form.items.map((item, index) => (
              <div className="admin__item-row" key={index}>
                <input className="admin__input" placeholder="Medicine name" value={item.medicine_name ?? ''} onChange={(event) => setItem(index, { medicine_name: event.target.value })} />
                <input className="admin__input" placeholder="Dosage" value={item.dosage ?? ''} onChange={(event) => setItem(index, { dosage: event.target.value })} />
                <input className="admin__input" placeholder="Frequency" value={item.frequency ?? ''} onChange={(event) => setItem(index, { frequency: event.target.value })} />
                <input className="admin__input" placeholder="Duration" value={item.duration ?? ''} onChange={(event) => setItem(index, { duration: event.target.value })} />
                <button className="btn btn--outline btn--sm" disabled={form.items.length <= 1} onClick={() => setForm((current) => ({ ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) }))}>Remove</button>
              </div>
            ))}

            <div className="admin__modal-actions">
              <button className="btn btn--outline" disabled={busy} onClick={() => { setFormOpen(false); setEditingId(null); }}>Cancel</button>
              <button className="btn btn--primary" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save prescription'}</button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
