import PDFDocument from 'pdfkit';

function ascii(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[^\x20-\x7E]/g, '');
}

function money(value, currency = 'INR') {
  const symbols = { INR: 'INR', USD: '$', EUR: 'EUR', GBP: 'GBP' };
  const key = String(currency).toUpperCase();
  const symbol = Object.prototype.hasOwnProperty.call(symbols, key) ? symbols[key] : key;
  return `${symbol} ${Number(value ?? 0).toFixed(2)}`;
}

export { money };

function createDoc() {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));
  const done = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
  return { doc, done };
}

export async function renderInvoicePdf({ invoice, patient, items }) {
  const { doc, done } = createDoc();
  doc.fontSize(20).text(ascii('Ma Lumiere Clinic'), { align: 'center' });
  doc.fontSize(10).text('123 Wellness Street, Malumere', { align: 'center' });
  doc.fontSize(10).text('Phone: 9987802355', { align: 'center' });
  doc.moveDown();
  doc.fontSize(12).text('INVOICE', { align: 'center' });
  doc.fontSize(10);
  doc.text(`Invoice: ${ascii(invoice?.invoice_number ?? '')}`);
  doc.text(`Date: ${ascii(invoice?.invoice_date ?? '')}`);
  doc.text(`Due: ${ascii(invoice?.due_date ?? '')}`);
  doc.moveDown();
  doc.fontSize(11);
  const rows = (items ?? []).map(
    (item) => `${ascii(item.description)} | Qty ${Number(item.quantity ?? 0)} | Unit ${money(item.unit_price ?? 0, 'INR')} | Total ${money(item.line_total ?? 0, 'INR')}`,
  );
  doc.text(rows.join('\n') || '(no items)', { align: 'left' });
  doc.moveDown();
  doc.text(`Subtotal: ${money(invoice?.subtotal ?? 0, 'INR')}`);
  doc.text(`Discount: ${money(invoice?.discount ?? 0, 'INR')}`);
  doc.text(`Tax: ${money(invoice?.tax ?? 0, 'INR')}`);
  doc.text(`Total: ${money(invoice?.total ?? 0, 'INR')}`);
  doc.text(`Paid: ${money(invoice?.paid_amount ?? 0, 'INR')}`);
  doc.text(`Balance: ${money(invoice?.balance_amount ?? 0, 'INR')}`);
  doc.text(`Status: ${ascii(invoice?.payment_status ?? 'unpaid')}`);
  const data = await done;
  return { filename: `invoice-${ascii(invoice?.invoice_number ?? '')}.pdf`, data };
}

export async function renderPrescriptionPdf({ prescription, items, doctor }) {
  const { doc, done } = createDoc();
  doc.fontSize(20).text(ascii('Ma Lumiere Clinic'), { align: 'center' });
  doc.fontSize(10).text('123 Wellness Street, Malumere', { align: 'center' });
  doc.fontSize(10).text('Phone: 9987802355', { align: 'center' });
  doc.moveDown();
  doc.fontSize(12).text('PRESCRIPTION', { align: 'center' });
  doc.fontSize(10);
  doc.text(`Prescription: ${ascii(prescription?.prescription_number ?? '')}`);
  doc.text(`Date: ${ascii(prescription?.prescription_date ?? '')}`);
  doc.text(`Version: ${Number(prescription?.version ?? 1)}`);
  doc.moveDown();
  doc.text(`Patient: ${ascii(`${doctor?.first_name ?? ''} ${doctor?.last_name ?? ''}`.trim())}`);
  doc.moveDown();
  const rows = (items ?? []).map(
    (item) => `${ascii(item.medicine_name)} | Dosage ${ascii(item.dosage ?? '')} | Freq ${ascii(item.frequency ?? '')} | Dur ${ascii(item.duration ?? '')}`,
  );
  doc.text(rows.join('\n') || '(no items)', { align: 'left' });
  doc.moveDown();
  doc.text(`Diagnosis: ${ascii(prescription?.diagnosis ?? '')}`);
  doc.text(`Advice: ${ascii(prescription?.advice ?? '')}`);
  doc.text(`Follow-up: ${ascii(prescription?.follow_up_date ?? '')}`);
  const data = await done;
  return { filename: `prescription-${ascii(prescription?.prescription_number ?? '')}-v${Number(prescription?.version ?? 1)}.pdf`, data };
}
