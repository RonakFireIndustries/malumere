import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import ContactForm from '@/components/ContactForm';
import Icon from '@/components/Icon';
import {
  CtaSection,
  ContactInfo,
  FaqList,
  Journey,
  PhilosophySection,
  SectionHead,
  TreatmentCard,
  TrustStrip,
} from '@/components/common';
import { clinic, doctor, faqs, hero, pageBySlug, treatmentCategories, treatments } from '@/data';

const { name: doctorName, qualifications: doctorQualifications, bio: doctorBio, expertise: doctorExpertise, image: doctorImage } = doctor;

export const metadata: Metadata = {
  title: pageBySlug.home?.seo.title,
  description: pageBySlug.home?.seo.description,
  alternates: { canonical: '/' },
};

const heroWords = hero.title.split(' ');
const heroLastWord = heroWords.pop() ?? '';

export default function HomePage() {
  return (
    <>
      <section className="hero">
        {hero.background && (
          <div
            className="hero__background"
            aria-hidden="true"
            style={{ '--hero-bg': `url('${hero.background}')` } as CSSProperties}
          />
        )}
        <div className="container hero__inner">
          <div className="hero__content">
            <p className="eyebrow" data-reveal="f e">{hero.eyebrow}</p>
            <h1 className="hero__title" data-reveal="left">
              {heroWords.join(' ')} <em>{heroLastWord}</em>
            </h1>
            <p className="hero__text" data-reveal="left">{hero.text}</p>
            <div className="hero__actions" data-reveal="left">
              <Link className="btn btn--primary" href={hero.primaryUrl || '/book-consultation/'}>
                {hero.primaryCta}
              </Link>
              <Link className="btn btn--outline" href={hero.secondaryUrl || '/treatments/'}>
                {hero.secondaryCta}
              </Link>
            </div>
            {clinic.phone && (
              <div className="hero__meta" data-reveal="fade">
                <span><Icon name="phone" size={16} /> {clinic.phone}</span>
                <span><Icon name="clock" size={16} /> Consultation by appointment</span>
              </div>
            )}
          </div>
          <div className="hero__media" data-reveal="right">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="hero__media-img"
              src={hero.image}
              width={900}
              height={1100}
              alt={clinic.name}
              fetchPriority="high"
              decoding="async"
            />
          </div>
        </div>
      </section>

      <TrustStrip />

      <section className="section doctor" id="doctor">
        <div className="container doctor__grid">
          <div className="doctor__media" data-reveal="left">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="doctor__img"
              src={doctorImage}
              width={900}
              height={1100}
              alt={doctorName}
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="doctor__content" data-reveal="right">
            <p className="eyebrow">MEET YOUR PHYSICIAN</p>
            <h2 className="doctor__name">{doctorName}</h2>
            <p className="doctor__qual">{doctorQualifications}</p>
            <div className="doctor__bio entry-content" dangerouslySetInnerHTML={{ __html: doctorBio }} />
            {doctorExpertise.length > 0 && (
              <ul className="expertise-list" aria-label="Areas of expertise">
                {doctorExpertise.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
            <Link className="btn btn--primary" href="/about/">Meet the Doctor</Link>
          </div>
        </div>
      </section>

      <section className="section treatments" id="treatments">
        <div className="container">
          <SectionHead
            eyebrow="What we treat"
            title="Aesthetic Medicine, thoughtfully done"
            lead="Medical and aesthetic care across the conditions that matter to you."
          />
          {treatmentCategories.length > 0 && (
            <ul className="chips" data-reveal="fade">
              {treatmentCategories.slice(0, 8).map((category) => (
                <li key={category.id}>
                  <Link className="chip" href={category.url}>{category.name}</Link>
                </li>
              ))}
            </ul>
          )}
          <div className="treatments__grid">
            {treatments.slice(0, 9).map((treatment) => (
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

      <Journey />
      <PhilosophySection />

      <section className="section section--tint">
        <div className="container">
          <SectionHead eyebrow="Questions" title="Frequently asked questions" />
          <FaqList items={faqs.slice(0, 6)} />
        </div>
      </section>

      <CtaSection />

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
