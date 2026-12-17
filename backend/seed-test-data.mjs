import { createPatient } from './src/services/patients.js';
import { findByContact } from './src/services/patients.js';
import { createAppointment } from './src/services/appointments.js';
import { createInvoice } from './src/services/invoices.js';
import {
  handleAdminCreatePrescription,
  handleAdminInvoicePayment,
} from './src/services/admin.js';

const patientEmail = 'meera.test@example.com';
const patientPhone = '9000000101';

let patient;
const existing = await findByContact(patientEmail, patientPhone);
if (existing) {
  patient = existing;
  console.log('PATIENT (existing)', { id: patient.id, patient_uid: patient.patient_uid });
} else {
  const patientResult = await createPatient({
    first_name: 'Meera',
    last_name: 'Test Patient',
    email: patientEmail,
    phone: patientPhone,
    date_of_birth: '1988-05-12',
    gender: 'female',
    status: 'active',
  });
  if (patientResult.error) throw new Error('createPatient failed: ' + JSON.stringify(patientResult.error));
  patient = patientResult.patient;
  console.log('PATIENT', patient);
}

const appointmentResult = await createAppointment({
  patient_id: patient.id,
  doctor_user_id: null,
  treatment_id: 1,
  appointment_date: '2026-12-21',
  start_time: '11:00',
  status: 'confirmed',
  appointment_type: 'new_consultation',
  notes: 'Admin test appointment',
  source: 'admin',
  patient_message: 'Interconnected test booking',
  confirmation_sent: 0,
});
if (appointmentResult.error) throw new Error('createAppointment failed: ' + JSON.stringify(appointmentResult.error));
console.log('APPOINTMENT', appointmentResult);

const prescriptionResult = await handleAdminCreatePrescription({
  patient_id: patient.id,
  appointment_id: appointmentResult.id,
  prescription_date: '2026-12-22',
  status: 'final',
  version: 1,
  diagnosis: 'Admin test diagnosis',
  advice: 'Admin test advice — follow up in 4 weeks.',
  follow_up_date: '2027-01-22',
  items: [
    { medicine_name: 'Test Medicine', dosage: '5mg', frequency: 'twice daily', duration: '10 days', sort_order: 0 },
  ],
});
if (prescriptionResult.status !== 201) throw new Error('createPrescription failed: ' + JSON.stringify(prescriptionResult));
const prescription = prescriptionResult.body.data;
console.log('PRESCRIPTION', prescription);

const invoiceResult = await createInvoice({
  patient_id: patient.id,
  appointment_id: appointmentResult.id,
  prescription_id: prescription.id,
  invoice_date: '2026-12-22',
  due_date: '2027-01-05',
  items: [
    { description: 'Consultation fee', quantity: 1, unit_price: 1200, item_type: 'consultation', treatment_id: 1 },
  ],
});
if (invoiceResult.error) throw new Error('createInvoice failed: ' + JSON.stringify(invoiceResult.error));
console.log('INVOICE', invoiceResult);

const paymentResult = await handleAdminInvoicePayment({
  id: invoiceResult.id,
  amount: null,
  method: 'cash',
});
if (paymentResult.status !== 200) throw new Error('recordPayment failed: ' + JSON.stringify(paymentResult));
console.log('PAYMENT', paymentResult.body.data);

console.log('\nINTERCONNECTED TEST DATA COMPLETE:');
console.log(` patient : ${patient.patient_uid} (id ${patient.id})`);
console.log(` booking : ${appointmentResult.booking_reference} (id ${appointmentResult.id})`);
console.log(` Rx      : ${prescription.prescription_number} (id ${prescription.id})`);
console.log(` invoice : id ${invoiceResult.id}`);
console.log(` payment : id ${paymentResult.body.data.payment.id}`);

process.exit(0);
