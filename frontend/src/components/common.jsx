import Link from 'next/link';
import { clinic, philosophy } from '@/data';
import Icon from './Icon';
export function RichText({ html, className = 'entry-content' }) {
    return <div className={className} dangerouslySetInnerHTML={{ __html: html }}/>;
}
export function Breadcrumbs({ items, currentPath }) {
    if (!items.length)
        return null;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.ma-lumiere.in';
    const schema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.label,
            item: item.url ? `${siteUrl}${item.url}` : `${siteUrl}${currentPath}`,
        })),
    };
    return (<nav className="breadcrumbs" aria-label="Breadcrumb" data-reveal="fade">
      {items.map((item, index) => (<span key={`${item.label}-${index}`}>
          {index > 0 && <span className="sep" aria-hidden="true">/</span>}
          {item.url ? (<Link href={item.url}>{item.label}</Link>) : (<span className="current" aria-current="page">
              {item.label}
            </span>)}
        </span>))}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}/>
    </nav>);
}
export function PageHero({ title, lead, crumbs, currentPath, }) {
    return (<section className="page-hero">
      <div className="container">
        <Breadcrumbs items={crumbs} currentPath={currentPath}/>
        <h1 className="page-hero__title">{title}</h1>
        {lead && <p className="page-hero__lead">{lead}</p>}
      </div>
    </section>);
}
export function SectionHead({ eyebrow, title, lead, center = true, }) {
    return (<div className={`section__head${center ? ' section__head--center' : ''}`}>
      <p className="eyebrow" data-reveal="fade">{eyebrow}</p>
      <h2 className="section__title" data-reveal="fade">{title}</h2>
      {lead && <p className="section__lead" data-reveal="fade">{lead}</p>}
    </div>);
}
const trustItems = [
    {
        icon: 'care',
        title: 'Personalised Care',
        text: 'Every plan is tailored to your skin, your history and your goals — never a one-size-fits-all routine.',
    },
    {
        icon: 'evidence',
        title: 'Evidence-Based Approach',
        text: 'Treatments are chosen on current medical evidence for your specific condition.',
    },
    {
        icon: 'advanced',
        title: 'Advanced Aesthetics',
        text: 'From medical-grade skin treatments to advanced aesthetic procedures — thoughtfully selected for your individual needs.',
    },
    {
        icon: 'patient',
        title: 'Patient-Centred',
        text: 'Clear consultation, honest guidance and care that respects your time and comfort.',
    },
];
export function TrustStrip() {
    return (<section className="section trust" aria-label="Why choose Ma Lumi\u00e8re">
      <div className="container">
        <div className="trust__grid">
          {trustItems.map((item, index) => (<div className="trust-card" key={item.title} data-reveal="up" style={{ transitionDelay: `${index * 60}ms` }}>
              <span className="trust-card__icon"><Icon name={item.icon} size={22}/></span>
              <div>
                <p className="trust-card__title">{item.title}</p>
                <p className="trust-card__text">{item.text}</p>
              </div>
            </div>))}
        </div>
      </div>
    </section>);
}
const journeySteps = [
    ['01', 'Consultation', 'A private discussion of your concerns, history and expectations.'],
    ['02', 'Skin Assessment', 'A careful clinical examination of your skin and its needs.'],
    ['03', 'Personalised Plan', 'A plan designed for your skin type, concerns and lifestyle.'],
    ['04', 'Treatment', 'Medical or aesthetic treatment carried out with care and precision.'],
    ['05', 'Follow-up', 'Reviewing progress and refining your plan as your skin responds.'],
];
export function Journey() {
    return (<section className="section section--champagne">
      <div className="container">
        <SectionHead eyebrow="The journey" title="Care that follows a considered path"/>
        <div className="journey__list">
          {journeySteps.map(([id, title, text], index) => (<div className="journey-step" key={id} data-reveal="up" style={{ transitionDelay: `${index * 70}ms` }}>
              <span className="journey-step__num">{id}</span>
              <h3 className="journey-step__title">{title}</h3>
              <p className="journey-step__text">{text}</p>
            </div>))}
        </div>
      </div>
    </section>);
}
export function PhilosophySection() {
    return (<section className="section philosophy">
      <div className="container container--narrow">
        <p className="eyebrow" data-reveal="fade" style={{ justifyContent: 'center' }}>
          Our philosophy
        </p>
        <blockquote className="philosophy__quote" data-reveal="fade">
          {philosophy.quote}
        </blockquote>
        <p className="philosophy__body" data-reveal="fade">{philosophy.body}</p>
      </div>
    </section>);
}
export function CtaSection() {
    return (<section className="section">
      <div className="container">
        <div className="cta__inner" data-reveal="fade">
          <p className="eyebrow" style={{ justifyContent: 'center' }}>Begin your skin journey</p>
          <h2 className="section__title">Begin Your Skin Journey</h2>
          <p>
            Book a private consultation and let us design a plan around your skin — its history, its
            concerns and the results you hope for.
          </p>
          <div className="cta__actions">
            <Link className="btn btn--light" href="/book-consultation/">Book a Consultation</Link>
            <Link className="btn btn--outline" style={{ borderColor: 'var(--color-ivory)', color: 'var(--color-ivory)' }} href="/contact/">
              Contact the clinic
            </Link>
          </div>
        </div>
      </div>
    </section>);
}
export function FaqList({ items, prefix = 'faq' }) {
    if (!items.length)
        return null;
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.ma-lumiere.in').replace(/\/$/, '');
    const faqSchema = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: items.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
                '@type': 'Answer',
                text: faq.answer,
            },
        })),
    };
    return (
      <div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, '\\u003c') }} />
        <div className="faq-list" data-accordion>
          {items.map((faq) => (<div className="faq-item" key={faq.id}>
              <h3 className="faq-item__heading">
                <button type="button" className="faq-item__button" id={`${prefix}-button-${faq.id}`} aria-expanded="false" aria-controls={`${prefix}-panel-${faq.id}`} data-accordion-button>
                  <span>{faq.question}</span>
                  <span className="faq-item__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                  </span>
                </button>
              </h3>
              <div className="faq-item__panel" id={`${prefix}-panel-${faq.id}`} role="region" aria-labelledby={`${prefix}-button-${faq.id}`} data-accordion-panel>
                <div className="faq-item__panel-inner entry-content">
                  <RichText html={faq.answer} className=""/>
                </div>
              </div>
            </div>))}
        </div>
      </div>
    );
}
export function TreatmentFaqList({ items }) {
    if (!items.length)
        return null;
    return (<div className="faq-list" data-accordion>
      {items.map((faq, index) => (<div className="faq-item" key={`${faq.question}-${index}`}>
          <h3 className="faq-item__heading">
            <button type="button" className="faq-item__button" id={`td-faq-button-${index}`} aria-expanded="false" aria-controls={`td-faq-panel-${index}`} data-accordion-button>
              <span>{faq.question}</span>
              <span className="faq-item__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M12 5v14M5 12h14"/>
                </svg>
              </span>
            </button>
          </h3>
          <div className="faq-item__panel" id={`td-faq-panel-${index}`} role="region" aria-labelledby={`td-faq-button-${index}`} data-accordion-panel>
            <div className="faq-item__panel-inner entry-content">
              <RichText html={faq.answer} className=""/>
            </div>
          </div>
        </div>))}
    </div>);
}
export function TreatmentCard({ treatment }) {
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.ma-lumiere.in').replace(/\/$/, '');
    const serviceSchema = {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: treatment.title,
        description: treatment.short || 'A consultation-led treatment planned around your skin.',
        provider: {
            '@type': 'MedicalClinic',
            '@id': `${siteUrl}/#clinic`,
            name: 'Ma Lumière',
        },
    };
    return (
      <div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema).replace(/</g, '\\u003c') }} />
        <article className="card" data-reveal="up">
          <Link className="card__media" href={treatment.path} tabIndex={-1} aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={treatment.image || treatment.imageFallback} alt={treatment.title} loading="lazy" decoding="async"/>
          </Link>
          <div className="card__body">
            {treatment.categories[0]?.name && <p className="card__cat">{treatment.categories[0]?.name}</p>}
            <h3 className="card__title"><Link href={treatment.path}>{treatment.title}</Link></h3>
            <p className="card__excerpt">{treatment.short || 'A consultation-led treatment planned around your skin.'}</p>
            <p className="card__action">
              <Link className="link-arrow" href={treatment.path}>
                Learn more
                <Icon name="arrow-right" size={18}/>
              </Link>
            </p>
          </div>
        </article>
      </div>
    );
}
export function LocalBusinessSchema({ path = '/' }) {
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.ma-lumiere.in').replace(/\/$/, '');
    const sameAs = [clinic.gbpUrl, clinic.socials?.instagram, clinic.socials?.facebook, clinic.socials?.youtube, clinic.socials?.linkedin].filter(Boolean);
    const schema = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'MedicalClinic',
                '@id': `${siteUrl}/#clinic`,
                name: 'Ma Lumière',
                alternateName: clinic.name,
                description: 'Consultation-led skin, hair and laser clinic in Mira Road East, serving Mira Bhayander.',
                url: `${siteUrl}/`,
                telephone: '+91-99878-02355',
                email: clinic.email,
                image: `${siteUrl}/assets/images/hero.jpg`,
                logo: `${siteUrl}/assets/images/logo-mark.png`,
                priceRange: '₹₹',
                address: {
                    '@type': 'PostalAddress',
                    streetAddress: 'Shop No. 117, 1st Floor, Vasudev Sky High, Kanakia Road, Beverly Park',
                    addressLocality: 'Mira Road East',
                    addressRegion: 'Maharashtra',
                    postalCode: '401105',
                    addressCountry: 'IN',
                },
                areaServed: ['Mira Road East', 'Mira Bhayander', 'Bhayander East', 'Bhayander West', 'Kashimira', 'Dahisar', 'Thane'],
                openingHoursSpecification: [
                    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '12:00', closes: '21:00' },
                    { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Sunday', opens: '12:00', closes: '17:00' },
                ],
                hasMap: clinic.directionsUrl || undefined,
                ...(sameAs.length ? { sameAs } : {}),
                medicalSpecialty: ['Dermatology'],
                availableService: [
                    { '@type': 'Service', name: 'Skin consultation and treatment planning' },
                    { '@type': 'Service', name: 'Acne and acne scar treatment' },
                    { '@type': 'Service', name: 'Pigmentation treatment' },
                    { '@type': 'Service', name: 'Laser hair reduction' },
                    { '@type': 'Service', name: 'Hair loss treatment' },
                ],
            },
            {
                '@type': 'Physician',
                '@id': `${siteUrl}/#physician`,
                name: 'Dr. Rishita Ray',
                jobTitle: 'Founder & Aesthetic Physician',
                worksFor: { '@id': `${siteUrl}/#clinic` },
                image: `${siteUrl}/uploads/2026/11/DR-IMAGE-1-900x1100.jpeg`,
                url: `${siteUrl}/about/`,
                medicalSpecialty: 'Dermatology',
            },
            {
                '@type': 'WebPage',
                '@id': `${siteUrl}${path}#webpage`,
                url: `${siteUrl}${path}`,
                isPartOf: { '@id': `${siteUrl}/#website` },
                about: { '@id': `${siteUrl}/#clinic` },
            },
            {
                '@type': 'WebSite',
                '@id': `${siteUrl}/#website`,
                url: `${siteUrl}/`,
                name: 'Ma Lumière',
                publisher: { '@id': `${siteUrl}/#clinic` },
                inLanguage: 'en-IN',
            },
        ],
    };
    return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />;
}

export function ContactInfo() {
    return (<div className="contact__info" data-reveal="left">
      <div className="contact-info__item">
        <span className="contact-info__icon"><Icon name="marker" size={20}/></span>
        <div>
          <p className="contact-info__label">Find us</p>
          <p className="contact-info__value">{clinic.address}</p>
          {clinic.directionsUrl && (<p className="contact-info__value">
              <a href={clinic.directionsUrl} target="_blank" rel="noopener noreferrer">Get directions</a>
            </p>)}
        </div>
      </div>
      {clinic.phone && (<div className="contact-info__item">
          <span className="contact-info__icon"><Icon name="phone" size={20}/></span>
          <div>
            <p className="contact-info__label">Call us</p>
            <p className="contact-info__value">
              <a href={`tel:${clinic.phoneHref}`}>{clinic.phone}</a>
            </p>
          </div>
        </div>)}
      {clinic.email && (<div className="contact-info__item">
          <span className="contact-info__icon"><Icon name="mail" size={20}/></span>
          <div>
            <p className="contact-info__label">Write to us</p>
            <p className="contact-info__value">
              <a href={`mailto:${clinic.email}`}>{clinic.email}</a>
            </p>
          </div>
        </div>)}
      {clinic.hours && (<div className="contact-info__item">
          <span className="contact-info__icon"><Icon name="clock" size={20}/></span>
          <div>
            <p className="contact-info__label">Opening hours</p>
            <p className="contact-info__value contact-info__hours">{clinic.hours}</p>
          </div>
        </div>)}
    </div>);
}
