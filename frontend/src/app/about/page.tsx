import type { Metadata } from 'next';
import Link from 'next/link';
import {
  CtaSection,
  Journey,
  PageHero,
  PhilosophySection,
  RichText,
} from '@/components/common';
import { doctor, pageBySlug } from '@/data';

const page = pageBySlug.about;

export const metadata: Metadata = {
  title: page?.seo.title,
  description: page?.seo.description,
  alternates: { canonical: page?.path },
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        title={page?.title ?? 'About'}
        lead={page?.excerpt}
        crumbs={[{ label: 'Home', url: '/' }, { label: 'About' }]}
        currentPath="/about/"
      />

      {page?.content && (
        <section className="section">
          <div className="container container--narrow entry-content">
            <RichText html={page.content} className="" />
          </div>
        </section>
      )}

      <section className="section doctor" id="doctor">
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
            {doctor.expertise.length > 0 && (
              <ul className="expertise-list" aria-label="Areas of expertise">
                {doctor.expertise.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
            <Link className="btn btn--primary" href="/book-consultation/">Book a Consultation</Link>
          </div>
        </div>
      </section>

      <Journey />
      <PhilosophySection />
      <CtaSection />
    </>
  );
}
