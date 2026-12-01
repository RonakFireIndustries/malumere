import type { Metadata } from 'next';
import PatientPortal from '@/components/PatientPortal';
import { PageHero } from '@/components/common';

export const metadata: Metadata = {
  title: 'Patient Portal | Ma Lumière',
  description: 'Secure access to your appointments, visits, prescriptions and invoices.',
  alternates: { canonical: '/patient-portal/' },
  robots: { index: false, follow: false },
};

export default function PortalPage() {
  return (
    <>
      <PageHero
        title="Patient Portal"
        lead="Sign in with the one-time link emailed to you to view your own records and invoices."
        crumbs={[{ label: 'Home', url: '/' }, { label: 'Patient Portal' }]}
        currentPath="/patient-portal/"
      />
      <section className="section">
        <div className="container container--narrow">
          <PatientPortal />
        </div>
      </section>
    </>
  );
}
