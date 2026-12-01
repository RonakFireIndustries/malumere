import type { Metadata } from 'next';
import BookingWidget from '@/components/BookingWidget';
import { ContactInfo, PageHero } from '@/components/common';
import { pageBySlug } from '@/data';

const page = pageBySlug['book-consultation'];

export const metadata: Metadata = {
  title: page?.seo.title ?? 'Book a Consultation | Ma Lumière',
  description: page?.seo.description,
  alternates: { canonical: page?.path ?? '/book-consultation/' },
};

export default function BookingPage() {
  return (
    <>
      <PageHero
        title="Book a Consultation"
        lead="Choose a time that suits you. Online payment is optional — your appointment is confirmed either way."
        crumbs={[{ label: 'Home', url: '/' }, { label: 'Book Consultation' }]}
        currentPath="/book-consultation/"
      />

      <section className="section">
        <div className="container">
          <BookingWidget />
        </div>
      </section>

      <section className="section section--champagne">
        <div className="container contact__grid">
          <div>
            <p className="eyebrow">Prefer to speak to us?</p>
            <h2 className="section__title section__head--left">Book directly with the clinic</h2>
            <p>
              If you would rather discuss your concern before choosing a slot, call or message us and we
              will help you plan your visit.
            </p>
          </div>
          <ContactInfo />
        </div>
      </section>
    </>
  );
}
