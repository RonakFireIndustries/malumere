import type { Metadata } from 'next';
import Link from 'next/link';
import Icon from '@/components/Icon';
import {
  Breadcrumbs,
  CtaSection,
  Journey,
  RichText,
  SectionHead,
  TreatmentCard,
} from '@/components/common';
import { doctor, faqs, pageBySlug, treatments } from '@/data';

const page = pageBySlug['skin-clinic-mira-bhayander'];

export const metadata: Metadata = {
  title: page?.seo.title,
  description: page?.seo.description,
  alternates: { canonical: page?.path },
};

export default function LocalHubPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <Breadcrumbs
            items={[{ label: 'Home', url: '/' }, { label: 'Skin Clinic in Mira Bhayander' }]}
            currentPath="/skin-clinic-mira-bhayander/"
          />
          <h1 className="page-hero__title">{page?.title ?? 'Skin Clinic in Mira Bhayander'}</h1>
          <p className="page-hero__lead">
            A consultation-led skin, hair and laser clinic in Mira Road East, serving Mira Bhayander and nearby areas.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container container--narrow entry-content">
          <RichText html={page?.content ?? ''} className="" />
        </div>
      </section>

      <section className="section doctor">
        <div className="container doctor__grid">
          <div className="doctor__media" data-reveal="left">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="doctor__img" src={doctor.image} width={900} height={1100} alt={doctor.name} loading="lazy" />
          </div>
          <div className="doctor__content" data-reveal="right">
            <p className="eyebrow">MEET YOUR PHYSICIAN</p>
            <h2 className="doctor__name">{doctor.name}</h2>
            <p className="doctor__qual">{doctor.qualifications}</p>
            <div className="doctor__bio entry-content" dangerouslySetInnerHTML={{ __html: doctor.bio }} />
            <Link className="btn btn--primary" href="/about/">Meet the Doctor</Link>
          </div>
        </div>
      </section>

      <Journey />

      <section className="section treatments" id="treatments">
        <div className="container">
          <SectionHead
            eyebrow="What we treat"
            title="Aesthetic Medicine, thoughtfully done"
            lead="Medical and aesthetic care across the conditions that matter to you."
          />
          <div className="treatments__grid">
            {treatments.slice(0, 6).map((treatment) => (
              <TreatmentCard key={treatment.id} treatment={treatment} />
            ))}
          </div>
          <p className="section__head section__head--center" style={{ margin: 'var(--sp-lg) 0 0' }} data-reveal="fade">
            <Link className="link-arrow" href="/treatments/">
              View all treatments
              <Icon name="arrow-right" size={18} />
            </Link>
          </p>
        </div>
      </section>

      <section className="section section--tint">
        <div className="container">
          <SectionHead eyebrow="Questions" title="Frequently asked questions" />
          <div className="faq-list" data-accordion>
            {faqs.slice(0, 4).map((faq) => (
              <div className="faq-item" key={faq.id}>
                <h3 className="faq-item__heading">
                  <button
                    type="button"
                    className="faq-item__button"
                    id={`hub-faq-button-${faq.id}`}
                    aria-expanded="false"
                    aria-controls={`hub-faq-panel-${faq.id}`}
                    data-accordion-button
                  >
                    <span>{faq.question}</span>
                    <span className="faq-item__icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M12 5v14M5 12h14" />
                      </svg>
                    </span>
                  </button>
                </h3>
                <div
                  className="faq-item__panel"
                  id={`hub-faq-panel-${faq.id}`}
                  role="region"
                  aria-labelledby={`hub-faq-button-${faq.id}`}
                  data-accordion-panel
                >
                  <div className="faq-item__panel-inner entry-content">
                    <RichText html={faq.answer} className="" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
