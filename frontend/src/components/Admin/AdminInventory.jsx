'use client';
import { useCallback, useEffect, useState } from 'react';
import { adminRequest } from '@/lib/admin';

const emptyForm = {
  name: '',
  brand: '',
  sku: '',
  unit: '',
  stock_quantity: 0,
  reorder_level: 0,
  unit_price: '',
  notes: '',
  is_active: true,
};

export default function AdminInventory({ token }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await adminRequest(token, `/inventory?search=${encodeURIComponent(search)}&stock=${encodeURIComponent(stockFilter)}&page=${page}&perPage=20`);
      if (result.ok) {
        setItems(result.data.items ?? []);
        setTotal(result.data.total ?? 0);
        setPages(result.data.pages ?? 1);
      } else {
        setError(result.data?.message ?? 'Unable to load inventory.');
      }
    } catch {
      setError('Unable to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [token, search, stockFilter, page]);

  useEffect(() => { void load(); }, [load]);

  const loadDetail = async (id) => {
    setDetailLoading(true);
    try {
      const result = await adminRequest(token, `/inventory/${id}`);
      if (result.ok) setSelected(result.data);
      else setSelected(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
    setNotice('');
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name ?? '',
      brand: item.brand ?? '',
      sku: item.sku ?? '',
      unit: item.unit ?? '',
      stock_quantity: Number(item.stock_quantity ?? 0),
      reorder_level: Number(item.reorder_level ?? 0),
      unit_price: item.unit_price ?? '',
      notes: item.notes ?? '',
      is_active: Number(item.is_active) !== 0,
    });
    setShowForm(true);
    setNotice('');
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        ...form,
        stock_quantity: Number(form.stock_quantity || 0),
        reorder_level: Number(form.reorder_level || 0),
        unit_price: form.unit_price === '' ? null : Number(form.unit_price),
        is_active: form.is_active ? 1 : 0,
      };
      const result = editing
        ? await adminRequest(token, `/inventory/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await adminRequest(token, '/inventory', { method: 'POST', body: JSON.stringify(payload) });
      if (result.ok) {
        setNotice(editing ? 'Medicine updated.' : 'Medicine added.');
        setShowForm(false);
        setEditing(null);
        await load();
        const savedId = result.data?.item?.id ?? editing?.id;
        if (savedId) await loadDetail(savedId);
      } else {
        setError(result.data?.message ?? 'Unable to save medicine.');
      }
    } finally {
      setSaving(false);
    }
  };

  const submitAdjust = async (direction) => {
    if (!selected?.item?.id) return;
    const qty = Number.parseInt(String(adjustQty), 10);
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Enter a quantity greater than zero.');
      return;
    }
    setAdjusting(true);
    setError('');
    setNotice('');
    try {
      const result = await adminRequest(token, `/inventory/${selected.item.id}/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          change_quantity: direction === 'in' ? qty : -qty,
          reason: adjustReason || (direction === 'in' ? 'Stock added' : 'Stock removed'),
        }),
      });
      if (result.ok) {
        setNotice('Stock updated.');
        setAdjustQty('');
        setAdjustReason('');
        await load();
        await loadDetail(selected.item.id);
      } else {
        setError(result.data?.message ?? 'Unable to update stock.');
      }
    } finally {
      setAdjusting(false);
    }
  };

  const stockBadge = (item) => {
    const qty = Number(item.stock_quantity ?? 0);
    const reorder = Number(item.reorder_level ?? 0);
    if (qty <= 0) return <span className="admin__badge admin__badge--cancelled">Out of stock</span>;
    if (qty <= reorder) return <span className="admin__badge admin__badge--pending">Low stock</span>;
    return <span className="admin__badge admin__badge--confirmed">In stock</span>;
  };

  return (
    <section className="admin__section">
      <div className="admin__section-head">
        <div>
          <h2 className="section__title">Inventory</h2>
          <p className="section__lead">Manage medicines, stock levels, and low-stock alerts.</p>
        </div>
        <div className="admin__filters">
          <input className="admin__input" type="search" placeholder="Search medicine, brand, SKU…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <select className="admin__select" value={stockFilter} onChange={(e) => { setStockFilter(e.target.value); setPage(1); }} aria-label="Stock filter">
            <option value="">All items</option>
            <option value="active">Active</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </select>
          <button className="btn btn--outline" onClick={() => void load()}>Refresh</button>
          <button className="btn btn--primary" onClick={openCreate}>Add medicine</button>
        </div>
      </div>

      {error ? <p className="form-message form-message--error">{error}</p> : null}
      {notice ? <p className="form-message form-message--success">{notice}</p> : null}

      {showForm ? (
        <form className="admin__card admin__form" onSubmit={save}>
          <h3 className="admin__card-title">{editing ? 'Edit medicine' : 'Add medicine'}</h3>
          <div className="admin__form-grid">
            <label className="admin__field"><span>Name *</span><input className="admin__input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
            <label className="admin__field"><span>Brand</span><input className="admin__input" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></label>
            <label className="admin__field"><span>SKU / Code</span><input className="admin__input" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></label>
            <label className="admin__field"><span>Unit</span><input className="admin__input" placeholder="tablet, ml, tube…" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></label>
            <label className="admin__field">
              <span>{editing ? 'Current stock (adjust below)' : 'Quantity (opening stock)'}</span>
              <input className="admin__input" type="number" min="0" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} disabled={!!editing} />
            </label>
            <label className="admin__field"><span>Reorder level</span><input className="admin__input" type="number" min="0" value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: e.target.value })} /></label>
            <label className="admin__field"><span>Unit price</span><input className="admin__input" type="number" min="0" step="0.01" value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} /></label>
            <label className="admin__field"><span>Status</span>
              <select className="admin__select" value={form.is_active ? '1' : '0'} onChange={(e) => setForm({ ...form, is_active: e.target.value === '1' })}>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </label>
          </div>
          <label className="admin__field"><span>Notes</span><textarea className="admin__input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <div className="admin__actions">
            <button className="btn btn--primary" type="submit" disabled={saving}>{saving ? 'Saving…' : (editing ? 'Update medicine' : 'Add medicine')}</button>
            <button className="btn btn--outline" type="button" onClick={() => { setShowForm(false); setEditing(null); }}>Cancel</button>
          </div>
        </form>
      ) : null}

      <div className="admin__grid-2">
        <div className="admin__card admin__table-wrap">
          {loading ? <p className="admin__empty">Loading inventory…</p> : (
            <table className="admin__table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Stock</th>
                  <th>Reorder</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className={selected?.item?.id === item.id ? 'admin__row--selected' : ''} onClick={() => void loadDetail(item.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') void loadDetail(item.id); }}>
                    <td>
                      <div>{item.name}</div>
                      <div className="admin__muted">{[item.brand, item.sku].filter(Boolean).join(' · ') || '—'}</div>
                    </td>
                    <td>{Number(item.stock_quantity ?? 0)} {item.unit ?? ''}</td>
                    <td>{Number(item.reorder_level ?? 0)}</td>
                    <td>{stockBadge(item)}</td>
                  </tr>
                ))}
                {!items.length ? <tr><td colSpan={4} className="admin__empty">No medicines found.</td></tr> : null}
              </tbody>
            </table>
          )}
          <div className="admin__pager">
            <span>{total} item(s)</span>
            <div>
              <button className="btn btn--outline btn--sm" disabled={page <= 1} onClick={() => setPage((v) => Math.max(1, v - 1))}>Previous</button>
              <button className="btn btn--outline btn--sm" disabled={page >= pages} onClick={() => setPage((v) => v + 1)}>Next</button>
            </div>
          </div>
        </div>

        <div className="admin__card">
          <h3 className="admin__card-title">Medicine details</h3>
          {detailLoading ? <p className="admin__empty">Loading…</p> : null}
          {!detailLoading && !selected?.item ? <p className="admin__empty">Select a medicine to view details and adjust stock.</p> : null}
          {selected?.item ? (
            <div className="admin__profile">
              <dl className="admin__facts">
                <div><dt>Name</dt><dd>{selected.item.name}</dd></div>
                <div><dt>Brand</dt><dd>{selected.item.brand || '—'}</dd></div>
                <div><dt>SKU</dt><dd>{selected.item.sku || '—'}</dd></div>
                <div><dt>Unit</dt><dd>{selected.item.unit || '—'}</dd></div>
                <div><dt>Stock</dt><dd>{Number(selected.item.stock_quantity ?? 0)} {selected.item.unit ?? ''}</dd></div>
                <div><dt>Reorder level</dt><dd>{Number(selected.item.reorder_level ?? 0)}</dd></div>
                <div><dt>Unit price</dt><dd>{selected.item.unit_price != null ? String(selected.item.unit_price) : '—'}</dd></div>
                <div><dt>Status</dt><dd>{Number(selected.item.is_active) !== 0 ? 'Active' : 'Inactive'}</dd></div>
              </dl>

              <div className="admin__actions" style={{ marginTop: '12px' }}>
                <button className="btn btn--outline btn--sm" onClick={() => openEdit(selected.item)}>Edit medicine</button>
              </div>

              <h4 className="admin__card-sub">Adjust stock</h4>
              <div className="admin__form-grid">
                <label className="admin__field"><span>Quantity</span><input className="admin__input" type="number" min="1" value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} placeholder="e.g. 10" /></label>
                <label className="admin__field"><span>Reason</span><input className="admin__input" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Purchase, used, correction…" /></label>
              </div>
              <div className="admin__actions">
                <button className="btn btn--primary btn--sm" disabled={adjusting} onClick={() => void submitAdjust('in')}>Add stock</button>
                <button className="btn btn--outline btn--sm" disabled={adjusting} onClick={() => void submitAdjust('out')}>Remove stock</button>
              </div>

              <h4 className="admin__card-sub">Recent movements</h4>
              <div className="admin__list">
                {(selected.movements ?? []).map((m) => (
                  <div key={m.id} className="admin__list-row">
                    <span>{Number(m.change_quantity) > 0 ? `+${m.change_quantity}` : m.change_quantity} · {m.reason || '—'}</span>
                    <span>{m.created_at ? new Date(m.created_at).toLocaleString() : ''}</span>
                  </div>
                ))}
                {!selected.movements?.length ? <p className="admin__empty">No stock movements yet.</p> : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
