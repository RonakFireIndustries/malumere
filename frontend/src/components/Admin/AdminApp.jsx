'use client';
import { useEffect, useState } from 'react';
import AdminLogin from './AdminLogin';
import AdminAppointments from './AdminAppointments';
import AdminCustomers from './AdminCustomers';
import AdminPrescriptions from './AdminPrescriptions';
import AdminInvoices from './AdminInvoices';
import AdminInventory from './AdminInventory';
import { ADMIN_SESSION_EXPIRED_EVENT, readAdminToken, writeAdminToken } from '@/lib/admin';
const TABS = [
    { key: 'appointments', label: 'Bookings' },
    { key: 'customers', label: 'Customers' },
    { key: 'prescriptions', label: 'Prescriptions' },
    { key: 'invoices', label: 'Invoices & Payments' },
    { key: 'inventory', label: 'Inventory' },
];
export default function AdminApp() {
    const [token, setToken] = useState(null);
    const [ready, setReady] = useState(false);
    const [tab, setTab] = useState('appointments');
    const [notice, setNotice] = useState('');
    useEffect(() => {
        const stored = readAdminToken();
        setToken(stored);
        setReady(true);
    }, []);
    useEffect(() => {
        const handleExpired = () => {
            writeAdminToken(null);
            setToken(null);
            setNotice('Your session expired. Please sign in again.');
        };
        window.addEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleExpired);
        return () => window.removeEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleExpired);
    }, []);
    const logout = async () => {
        const current = token;
        if (current) {
            try {
                await fetch('/api/admin/auth/logout', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json', authorization: `Bearer ${current}` },
                    cache: 'no-store',
                });
            }
            catch {
                /* ignore */
            }
        }
        writeAdminToken(null);
        setToken(null);
    };
    if (!ready || !token) {
        return (<AdminLogin notice={notice} onSuccess={(value) => {
                setNotice('');
                setToken(value);
            }}/>);
    }
    return (<div className="admin">
      <aside className="admin__sidebar">
        <div className="admin__brand">
          <span className="admin__brand-name">Ma LumiA"re</span>
          <span className="admin__brand-sub">Clinic Operations</span>
        </div>
        <nav className="admin__nav">
          {TABS.map((item) => (<button key={item.key} type="button" className={`admin__nav-item${tab === item.key ? ' admin__nav-item--active' : ''}`} onClick={() => setTab(item.key)}>
              {item.label}
            </button>))}
        </nav>
        <button type="button" className="admin__nav-item" onClick={() => void logout()}>
          Sign out
        </button>
      </aside>
      <div className="admin__main">
        <header className="admin__topbar">
          <div>
            <h1 className="admin__page-title">Admin</h1>
            <p className="admin__page-sub">Manage bookings, customers, prescriptions, invoices, and medicine inventory.</p>
          </div>
          <button type="button" className="btn btn--outline" onClick={() => void logout()}>Sign out</button>
        </header>
        <main className="admin__content">
          {tab === 'appointments' ? <AdminAppointments token={token}/> : null}
          {tab === 'customers' ? <AdminCustomers token={token}/> : null}
          {tab === 'prescriptions' ? <AdminPrescriptions token={token}/> : null}
          {tab === 'invoices' ? <AdminInvoices token={token}/> : null}
          {tab === 'inventory' ? <AdminInventory token={token}/> : null}
        </main>
      </div>
    </div>);
}
