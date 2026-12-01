import type { Metadata } from 'next';
import ContactForm from '@/components/ContactForm';
import { ContactInfo, PageHero, SectionHead } from '@/components/common';
import { pageBySlug } from '@/data';

const page = pageBySlug.contact;

export const metadata: Metadata = {
  title: page?.seo.title,
  description: page?.seo.description,
  alternates: { canonical: page?.path },
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        title={page?.title ?? 'Contact'}
        lead={page?.excerpt}
        crumbs={[{ label: 'Home', url: '/' }, { label: 'Contact' }]}
        currentPath="/contact/"
      />
      <section className="section contact" id="contact">
        <div className="container">
          <SectionHead eyebrow="Get in touch" title="We would love to hear from you" />
          <div className="contact__grid">
            <ContactInfo />
            <div className="contact__form" data-reveal="right">
              <ContactForm />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
