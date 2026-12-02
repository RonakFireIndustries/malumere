import Link from 'next/link';
import { clinic, footer, navigation, treatments } from '@/data';
import Icon from './Icon';

export default function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer__grid">
          <div className="footer__col">
            <p className="footer__brand-name">{clinic.name}</p>
            <p className="footer__about">{footer.about}</p>
            {Object.keys(clinic.socials).length > 0 && (
              <div className="footer__social">
                {Object.entries(clinic.socials).map(([key, url]) => (
                  <a key={key} href={url} target="_blank" rel="noopener noreferrer" aria-label={key}>
                    <Icon name={key} size={18} />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="footer__col">
            <p className="footer__heading">Navigation</p>
            <ul className="menu">
              {navigation.footer.map((item) => (
                <li key={item.id}>
                  <Link href={item.url}>{item.label}</Link>
                </li>
              ))}
              <li>
                <Link href="/book-consultation/">Book Consultation</Link>
              </li>
            </ul>
          </div>

          <div className="footer__col">
            <p className="footer__heading">Treatments</p>
            <ul>
              {treatments.slice(0, 6).map((treatment) => (
                <li key={treatment.id}>
                  <Link href={treatment.path}>{treatment.title}</Link>
                </li>
              ))}
              <li>
                <Link href="/skin-clinic-mira-bhayander/">Skin clinic in Mira-Bhayander</Link>
              </li>
            </ul>
          </div>

          <div className="footer__col">
            <p className="footer__heading">Contact</p>
            <ul className="footer__contact">
              {clinic.address && (
                <li>
                  <Icon name="marker" size={16} />
                  <span>{clinic.address}</span>
                </li>
              )}
              {clinic.phone && (
                <li>
                  <Icon name="phone" size={16} />
                  <a href={`tel:${clinic.phoneHref}`}>{clinic.phone}</a>
                </li>
              )}
              {clinic.directionsUrl && (
                <li>
                  <Icon name="marker" size={16} />
                  <a href={clinic.directionsUrl} target="_blank" rel="noopener noreferrer">
                    Get directions
                  </a>
                </li>
              )}
              {clinic.email && (
                <>
                  <li>
                    <Icon name="mail" size={16} />
                    <a href={`mailto:${clinic.email}`}>{clinic.email}</a>
                  </li>
                  <li>
                    <Icon name="mail" size={16} />
                    <a href="mailto:info@ma-lumiere.in">info@ma-lumiere.in</a>
                  </li>
                </>
              )}
              {clinic.hours && (
                <li>
                  <Icon name="clock" size={16} />
                  <span className="contact-info__hours">{clinic.hours}</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <p>
            &copy; {year} {clinic.name}. All rights reserved.
          </p>
          <nav className="footer__bottom-links" aria-label="Legal links">
            <Link href="/patient-portal/">Patient portal</Link>
            <Link href="/results/acne-treatment-case-reference/">Results</Link>
            <Link href="/admin/">Clinic admin</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
