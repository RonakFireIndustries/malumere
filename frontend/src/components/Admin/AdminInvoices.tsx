'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminRequest } from '@/lib/admin';

type InvoiceItem = {
  id?: number;
  item_type?: string;
  treatment_id?: number | null;
  description?: string;
  quantity?: number;
  unit_price?: number;
  discount?: number;
  tax?: number;
  line_total?: number;
};

type Invoice = {
  id: number;
  invoice_number?: string;
  patient_id?: number;
  appointment_id?: number | null;
  prescription_id?: number | null;
  subtotal?: number;
  discount?: number;
  tax?: number;
  total?: number;
  paid_amount?: number;
  balance_amount?: number;
  payment_status?: string;
  invoice_date?: string;
  due_date?: string;
  created_at?: string;
  updated_at?: string;
  p_first_name?: string;
  p_last_name?: string;
  p_uid?: string;
};

type AdminListResponse<T> = { items?: T[]; total?: number; pages?: number; page?: number; perPage?: number; message?: string };

type Props = { token: string };

export default function AdminInvoices({ token }: Props) {
  const [items, setItems] = useState<Invoice[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<{ invoice: Invoice; items: InvoiceItem[]; patient: { first_name?: string; last_name?: string; patient_uid?: string } | null } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminRequest<AdminListResponse<Invoice>>(`${token}`, `/invoices?status=${encodeURIComponent(status)}&patientId=&page=${page}&perPage=20`);
      if (result.ok) {
        setItems(result.data.items ?? []);
        setTotal(result.data.total ?? 0);
        setPages(result.data.pages ?? 1);
      } else {
        setError(result.data?.message ?? 'Unable to load invoices.');
      }
    } catch {
      setError('Unable to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [token, status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadDetail = async (id: number) => {
    setDetailLoading(true);
    try {
      const result = await adminRequest<{ data?: { invoice: Invoice; items: InvoiceItem[]; patient: { first_name?: string; last_name?: string; patient_uid?: string } } }>(`${token}`, `/invoices/${id}`);
      if (result.ok && result.data.data) {
        setDetail({ invoice: result.data.data.invoice, items: result.data.data.items ?? [], patient: result.data.data.patient ?? null });
      } else {
        setDetail(null);
      }
    } finally {
      setDetailLoading(false);
    }
  };

  const markPaid = async (invoice: Invoice) => {
    const result = await adminRequest(token, `/invoices/${invoice.id}/payments`, { method: 'POST', body: JSON.stringify({ amount: invoice.balance_amount, method: 'cash' }) });
    if (result.ok) {
      await load();
      await loadDetail(invoice.id);
    }
  };

  return (
    <section className="admin__section">
      <div className="admin__section-head">
        <div>
          <h2 className="section__title">Invoices & payments</h2>
          <p className="section__lead">Review invoices and record payments.</p>
        </div>
        <div className="admin__filters">
          <select className="admin__select" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="unpaid">unpaid</option>
            <option value="partial">partial</option>
            <option value="paid">paid</option>
            <option value="void">void</option>
          </select>
          <button className="btn btn--outline" onClick={() => void load()}>Refresh</button>
        </div>
      </div>

      {error ? <p className="form-message form-message--error">{error}</p> : null}
      {loading ? <p className="admin__empty">Loading invoices…</p> : null}

      {!loading ? (
        <div className="admin__card admin__table-wrap">
          <table className="admin__table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Patient</th>
                <th>Date</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((invoice) => (
                <tr key={invoice.id}>
                  <td>{invoice.invoice_number ?? `ID ${invoice.id}`}</td>
                  <td>{`${invoice.p_first_name ?? ''} ${invoice.p_last_name ?? ''}`.trim()}{invoice.p_uid ? ` (${invoice.p_uid})` : ''}</td>
                  <td>{String(invoice.invoice_date ?? '')}</td>
                  <td>{String(invoice.total ?? 0)}</td>
                  <td>{String(invoice.paid_amount ?? 0)}</td>
                  <td>{String(invoice.balance_amount ?? 0)}</td>
                  <td><span className="admin__badge admin__badge--invoice">{String(invoice.payment_status ?? '')}</span></td>
                  <td>
                    <div className="admin__actions">
                      <button className="btn btn--outline btn--sm" onClick={() => void loadDetail(invoice.id)}>View</button>
                      {String(invoice.payment_status) !== 'paid' ? <button className="btn btn--primary btn--sm" onClick={() => void markPaid(invoice)}>Mark paid</button> : null}
                    </div>
                  </td>
                </tr>
              ))}
              {!items.length ? <tr><td colSpan={8} className="admin__empty">No invoices found.</td></tr> : null}
            </tbody>
          </table>
          <div className="admin__pager">
            <span>{total} invoice(s)</span>
            <div>
              <button className="btn btn--outline btn--sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
              <button className="btn btn--outline btn--sm" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          </div>
        </div>
      ) : null}

      {detailLoading ? <p className="admin__empty">Loading invoice…</p> : null}
      {!detailLoading && detail?.invoice ? (
        <div className="admin__card">
          <h3 className="admin__card-title">Invoice {detail.invoice.invoice_number}</h3>
          <dl className="admin__facts">
            <div><dt>Patient</dt><dd>{`${detail.patient?.first_name ?? ''} ${detail.patient?.last_name ?? ''}`.trim() || '—'}</dd></div>
            <div><dt>Invoice date</dt><dd>{String(detail.invoice.invoice_date ?? '')}</dd></div>
            <div><dt>Due</dt><dd>{String(detail.invoice.due_date ?? '')}</dd></div>
            <div><dt>Total</dt><dd>{String(detail.invoice.total ?? 0)}</dd></div>
            <div><dt>Paid</dt><dd>{String(detail.invoice.paid_amount ?? 0)}</dd></div>
            <div><dt>Balance</dt><dd>{String(detail.invoice.balance_amount ?? 0)}</dd></div>
            <div><dt>Status</dt><dd>{String(detail.invoice.payment_status ?? '')}</dd></div>
          </dl>
          <h4 className="admin__card-sub">Line items</h4>
          <div className="admin__table-wrap">
            <table className="admin__table">
              <thead>
                <tr><th>Description</th><th>Qty</th><th>Unit</th><th>Total</th></tr>
              </thead>
              <tbody>
                {(detail.items ?? []).map((item) => (
                  <tr key={String(item.id)}>
                    <td>{String(item.description ?? '')}</td>
                    <td>{String(item.quantity ?? 0)}</td>
                    <td>{String(item.unit_price ?? 0)}</td>
                    <td>{String(item.line_total ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}