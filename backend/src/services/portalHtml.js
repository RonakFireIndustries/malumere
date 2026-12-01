import { one, query } from '../db.js';
import { ML } from '../env.js';
import { htmlEscape } from '../util.js';

function esc(value) {
  return htmlEscape(value ?? '');
}

function notice(flag) {
  switch (flag) {
    case 'ok':
      return '<p class="ml-portal-notice ml-portal-notice--ok">Welcome back — you are signed in.</p>';
    case 'sent':
      return '<p class="ml-portal-notice">If a matching record exists, a sign-in link has been sent to that email address. It expires in 15 minutes.</p>';
    case 'empty':
      return '<p class="ml-portal-notice ml-portal-notice--error">Please enter your phone number or the email address you gave the clinic.</p>';
    case 'error':
      return '<p class="ml-portal-notice ml-portal-notice--error">That link could not be used. Please request a new one.</p>';
    case 'invalid':
      return '<p class="ml-portal-notice ml-portal-notice--error">That link is invalid or has expired. Please request a new one.</p>';
    default:
      return '';
  }
}

export async function renderLoginForm(flag = '') {
  const loginAction = `${ML.frontendUrl}/patient-portal/?ml_login=${encodeURIComponent(flag)}`;
  return `<div class="ml-portal">
    ${notice(flag)}
    <h2 class="ml-portal__title">Patient portal sign-in</h2>
    <p class="ml-portal__intro">Enter the phone number or email address you provided at the clinic. We will email you a one-time sign-in link.</p>
    <form method="post" action="${esc(loginAction)}" class="ml-portal__form">
      <input type="hidden" name="ml_action" value="portal_request" />
      <p><label>Email address<br /><input type="email" name="email" value="" autocomplete="email" /></label></p>
      <p><label>Phone number<br /><input type="tel" name="phone" value="" autocomplete="tel" /></label></p>
      <p><button type="submit" class="button">Email me a sign-in link</button></p>
    </form>
  </div>`;
}

function profileSection(patient) {
  const name = `${String(patient.first_name ?? '')} ${String(patient.last_name ?? '')}`.trim();
  const rows = [
    ['Name', name],
    ['Record number', String(patient.patient_uid ?? '')],
    ['Date of birth', patient.date_of_birth ? String(patient.date_of_birth) : '—'],
    ['Gender', patient.gender ? String(patient.gender).charAt(0).toUpperCase() + String(patient.gender).slice(1) : '—'],
    ['Phone', String(patient.phone ?? '')],
    ['Email', String(patient.email ?? '')],
    ['Address', [patient.address, patient.city].filter(Boolean).join(', ') || '—'],
  ];
  const body = rows
    .map(
      ([label, value]) =>
        `<div><dt>${esc(label)}</dt><dd>${esc(value || '—')}</dd></div>`,
    )
    .join('');
  return `<section class="ml-portal__section"><h3>My details</h3><dl class="ml-portal__dl">${body}</dl></section>`;
}

async function appointmentsSection(patientId) {
  const rows = await query(
    `SELECT a.appointment_date, a.start_time, a.end_time, a.status, a.booking_reference, t.name AS treatment_name
     FROM wp_ml_appointments a LEFT JOIN wp_ml_treatments t ON t.id = a.treatment_id
     WHERE a.patient_id = ? ORDER BY a.appointment_date DESC, a.start_time DESC LIMIT 20`,
    [Number(patientId) || 0],
  );
  if (!rows.length) {
    return '<section class="ml-portal__section"><h3>Appointments</h3><p class="ml-portal__empty">No appointments on record.</p></section>';
  }
  const table = `<table class="ml-portal__table">
      <thead><tr><th>Date</th><th>Time</th><th>Service</th><th>Status</th></tr></thead>
      <tbody>
        ${rows
          .map(
            (row) =>
              `<tr><td>${esc(row.appointment_date)}</td><td>${esc(`${String(row.start_time ?? '')}–${String(row.end_time ?? '')}`)}</td><td>${esc(row.treatment_name ?? '—')}</td><td>${esc(row.status ?? '')}</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
  return `<section class="ml-portal__section"><h3>Appointments</h3>${table}</section>`;
}

async function visitsSection(patientId) {
  const rows = await query(
    `SELECT id, visit_date, visit_number, chief_complaint, status FROM wp_ml_visits WHERE patient_id = ? ORDER BY visit_date DESC, id DESC LIMIT 20`,
    [Number(patientId) || 0],
  );
  if (!rows.length) {
    return '<section class="ml-portal__section"><h3>Visits</h3><p class="ml-portal__empty">No visits on record.</p></section>';
  }
  const table = `<table class="ml-portal__table">
      <thead><tr><th>Date</th><th>Visit</th><th>Summary</th><th>Status</th></tr></thead>
      <tbody>
        ${rows
          .map(
            (row) =>
              `<tr><td>${esc(row.visit_date)}</td><td>${esc(row.visit_number)}</td><td>${esc(row.chief_complaint)}</td><td>${esc(row.status)}</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
  return `<section class="ml-portal__section"><h3>Visits</h3>${table}</section>`;
}

async function prescriptionsSection(patientId) {
  const rows = await query(
    `SELECT id, prescription_date, prescription_number, status, version FROM wp_ml_prescriptions WHERE patient_id = ? ORDER BY id DESC LIMIT 30`,
    [Number(patientId) || 0],
  );
  if (!rows.length) {
    return '<section class="ml-portal__section"><h3>Prescriptions</h3><p class="ml-portal__empty">No prescriptions on record.</p></section>';
  }
  const table = `<table class="ml-portal__table">
      <thead><tr><th>Date</th><th>Number</th><th>Status</th><th></th></tr></thead>
      <tbody>
        ${rows
          .map((row) => {
            const pdf = String(row.status) === 'final' && row.prescription_number
              ? `<a class="ml-portal__pdf" href="${ML.frontendUrl}/patient-portal/?ml_portal=pdf&kind=prescription&id=${Number(row.id)}">PDF</a>`
              : '';
            return `<tr><td>${esc(row.prescription_date)}</td><td>${esc(row.prescription_number)} <span class="ml-portal__muted">v${Number(row.version || 1)}</span></td><td>${esc(row.status)}</td><td>${pdf}</td></tr>`;
          })
          .join('')}
      </tbody>
    </table>`;
  return `<section class="ml-portal__section"><h3>Prescriptions</h3>${table}</section>`;
}

async function sessionsSection(patientId) {
  const rows = await query('SELECT * FROM wp_ml_treatment_sessions WHERE patient_id = ? ORDER BY session_number ASC, id ASC', [Number(patientId) || 0]);
  if (!rows.length) {
    return '<section class="ml-portal__section"><h3>Treatment sessions</h3><p class="ml-portal__empty">No treatment sessions on record.</p></section>';
  }
  const table = `<table class="ml-portal__table">
      <thead><tr><th>Session</th><th>Date</th><th>Status</th></tr></thead>
      <tbody>
        ${rows
          .map(
            (row) =>
              `<tr><td>#${Number(row.session_number || 1)}</td><td>${esc(row.scheduled_date)}</td><td>${esc(row.status)}</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
  return `<section class="ml-portal__section"><h3>Treatment sessions</h3>${table}</section>`;
}

async function followupsSection(patientId) {
  const rows = await query('SELECT * FROM wp_ml_followups WHERE patient_id = ? ORDER BY followup_date ASC, id DESC LIMIT 20', [Number(patientId) || 0]);
  if (!rows.length) {
    return '<section class="ml-portal__section"><h3>Follow-ups</h3><p class="ml-portal__empty">No follow-ups on record.</p></section>';
  }
  const table = `<table class="ml-portal__table">
      <thead><tr><th>Date</th><th>Status</th><th>Notes</th></tr></thead>
      <tbody>
        ${rows
          .map(
            (row) =>
              `<tr><td>${esc(row.followup_date)}</td><td>${esc(row.status)}</td><td>${esc(row.notes)}</td></tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
  return `<section class="ml-portal__section"><h3>Follow-ups</h3>${table}</section>`;
}

async function billingSection(patientId) {
  const rows = await query(
    `SELECT * FROM wp_ml_invoices WHERE patient_id = ? ORDER BY invoice_date DESC, id DESC LIMIT 20`,
    [Number(patientId) || 0],
  );
  if (!rows.length) {
    return '<section class="ml-portal__section"><h3>Billing</h3><p class="ml-portal__empty">No invoices on record.</p></section>';
  }
  const statusLabels = { unpaid: 'Unpaid', partial: 'Part paid', paid: 'Paid', void: 'Void' };
  const table = `<table class="ml-portal__table">
      <thead><tr><th>Invoice</th><th>Date</th><th>Total</th><th>Balance</th><th>Status</th><th></th></tr></thead>
      <tbody>
        ${rows
          .map((row) => {
            const status = String(row.payment_status ?? 'unpaid');
            const label = statusLabels[status] ?? status;
            const pdf = `<a class="ml-portal__pdf" href="${ML.frontendUrl}/patient-portal/?ml_portal=pdf&kind=invoice&id=${Number(row.id)}">PDF</a>`;
            return `<tr><td>${esc(row.invoice_number)}</td><td>${esc(row.invoice_date)}</td><td>${esc(row.total)}</td><td>${esc(row.balance_amount)}</td><td>${esc(label)}</td><td>${pdf}</td></tr>`;
          })
          .join('')}
      </tbody>
    </table>`;
  return `<section class="ml-portal__section"><h3>Billing</h3>${table}</section>`;
}

export async function renderDashboardHtml(patient) {
  const pid = Number(patient.id) || 0;
  const logoutUrl = `${ML.frontendUrl}/patient-portal/?ml_portal=logout`;
  const body = [
    `<div class="ml-portal ml-portal--dashboard">
      <header class="ml-portal__head">
        <div class="ml-portal__who"><strong>${esc(`${patient.first_name ?? ''} ${patient.last_name ?? ''}`.trim())}</strong><span class="ml-portal__uid">${esc(patient.patient_uid ?? '')}</span></div>
        <a class="ml-portal__logout" href="${esc(logoutUrl)}">Sign out</a>
      </header>
      ${profileSection(patient)}
      ${await appointmentsSection(pid)}
      ${await visitsSection(pid)}
      ${await prescriptionsSection(pid)}
      ${await sessionsSection(pid)}
      ${await followupsSection(pid)}
      ${await billingSection(pid)}
    </div>`,
  ].join('\n');
  return body;
}
