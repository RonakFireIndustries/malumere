'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clinic, navigation } from '@/data';

export default function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <header
      id="masthead"
      className={`site-header${scrolled ? ' is-scrolled' : ''}`}
      data-site-header
    >
      <div className="container site-header__inner">
        <div className="site-brand">
          <Link className="site-brand__link" href="/" rel="home" onClick={() => setOpen(false)}>
            <img
              className="site-brand__logo"
              src="/assets/images/logo-mark.png"
              width={35}
              height={46}
              alt=""
            />
            <span className="site-brand__text">
              <span className="site-brand__name">{clinic.name}</span>
              <span className="site-brand__tag">SKIN | HAIR | LASER</span>
            </span>
          </Link>
        </div>

        <nav
          id="site-navigation"
          className={`main-nav${open ? ' is-open' : ''}`}
          aria-label="Primary navigation"
        >
          <ul className="menu">
            {navigation.primary.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.url}
                  aria-current={pathname === item.url ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="nav-cta">
            <Link className="btn btn--primary" href="/book-consultation/" onClick={() => setOpen(false)}>
              Book Consultation
            </Link>
          </div>
        </nav>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="site-navigation"
          data-nav-toggle
          onClick={() => setOpen((value) => !value)}
        >
          <span className="nav-toggle__icon" aria-hidden="true" />
          <span className="visually-hidden">Toggle menu</span>
        </button>
      </div>
    </header>
  );
}
