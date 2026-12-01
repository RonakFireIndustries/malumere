import Link from 'next/link';
import { PageHero } from '@/components/common';

export default function NotFound() {
  return (
    <>
      <PageHero
        title="Page not found"
        lead="The page you were looking for is not available. You can return to the homepage or explore our treatments."
        crumbs={[{ label: 'Home', url: '/' }, { label: 'Not found' }]}
        currentPath="/404/"
      />
      <section className="section">
        <div className="container cta__actions">
          <Link className="btn btn--primary" href="/">Return to homepage</Link>
          <Link className="btn btn--outline" href="/treatments/">Explore treatments</Link>
        </div>
      </section>
    </>
  );
}
