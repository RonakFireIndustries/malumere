import type { Metadata } from 'next';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { Breadcrumbs, CtaSection, RichText } from '@/components/common';
import { pageBySlug, treatments } from '@/data';

const page = pageBySlug.treatments;

export const metadata: Metadata = {
  title: page?.seo.title,
  description: page?.seo.description,
  alternates: { canonical: page?.path },
};

export default function TreatmentsPage() {
  const heroImages = treatments.slice(0, 3).map((treatment) => treatment.image || treatment.imageFallback);

  return (
    <>
      <section className="td-hero td-hero--index">
        <div className="container">
          <div className="td-hero__grid">
            <div className="td-hero__body">
              <Breadcrumbs
                items={[{ label: 'Home', url: '/' }, { label: 'Treatments' }]}
                currentPath="/treatments/"
              />
              <p className="td-hero__cat">Medical &amp; aesthetic dermatology</p>
              <h1 className="td-hero__title">{page?.title ?? 'Treatments'}</h1>
              <p className="td-hero__lead">
                Every treatment begins with a private consultation. Explore the care we offer, then we
                will shape a plan around your skin and your goals.
              </p>
              <div className="td-hero__actions">
                <Link className="btn btn--primary" href="/book-consultation/">Book a Consultation</Link>
                <Link className="btn btn--outline" href="#treatment-index">View all treatments</Link>
              </div>
              <dl className="td-hero__facts">
                <div className="td-hero__fact">
                  <dt>Treatments</dt>
                  <dd>{treatments.length}</dd>
                </div>
                <div className="td-hero__fact">
                  <dt>Approach</dt>
                  <dd>Bespoke</dd>
                </div>
                <div className="td-hero__fact">
                  <dt>First step</dt>
                  <dd>Consultation</dd>
                </div>
              </dl>
            </div>
            <div className="td-hero__media td-hero__collage" data-reveal="fade">
              {heroImages.map((image, index) => (
                <figure className={`td-hero__tile td-hero__tile--${index}`} key={image}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt="" loading={index === 0 ? 'eager' : 'lazy'} />
                </figure>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="treatment-index">
        <div className="container">
          <header className="treatments-list__head" data-reveal="fade">
            <p className="eyebrow">The treatment menu</p>
            <h2 className="section__title">Every treatment, in one place</h2>
            <p className="treatments-list__lead">
              A complete index of the care we offer. Each treatment begins with a private consultation
              and is planned around your skin, your goals, and your schedule.
            </p>
          </header>

          <div className="treatments-list">
            {treatments.map((treatment, index) => (
              <article
                className={`td-row td-row--media-${index % 2 === 0 ? 'right' : 'left'}`}
                key={treatment.id}
                data-reveal="fade"
              >
                <div className="td-row__text">
                  <p className="treatments-list__number">{String(index + 1).padStart(2, '0')}</p>
                  <h3 className="treatments-list__title">
                    <Link href={treatment.path}>{treatment.title}</Link>
                  </h3>
                  {treatment.short && <p className="treatments-list__excerpt">{treatment.short}</p>}
                  {(treatment.sessions || treatment.downtime) && (
                    <ul className="treatments-list__meta">
                      {treatment.sessions && (
                        <li><span>Sessions</span>{treatment.sessions}</li>
                      )}
                      {treatment.downtime && (
                        <li><span>Downtime</span>{treatment.downtime}</li>
                      )}
                    </ul>
                  )}
                  <Link className="treatments-list__link" href={treatment.path}>
                    <span>Explore treatment</span>
                    <Icon name="arrow-right" />
                  </Link>
                </div>
                <figure className="td-row__media treatments-list__media">
                  <Link href={treatment.path} tabIndex={-1} aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={treatment.image || treatment.imageFallback} alt="" loading="lazy" />
                  </Link>
                </figure>
              </article>
            ))}
          </div>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
