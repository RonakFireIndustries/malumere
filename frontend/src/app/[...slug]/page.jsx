import { notFound } from 'next/navigation';
import { CtaSection, PageHero, RichText } from '@/components/common';
import { pages } from '@/data';
function findPage(slug) {
    const path = `/${slug.join('/')}/`;
    return pages.find((page) => page.path === path && page.content);
}
export async function generateStaticParams() {
    return pages
        .filter((page) => page.content && page.template === 'default')
        .map((page) => ({ slug: page.path.split('/').filter(Boolean) }));
}
export async function generateMetadata({ params }) {
    const { slug } = await params;
    const page = findPage(slug);
    if (!page)
        return {};
    return {
        title: page.seo.title || page.title,
        description: page.seo.description || page.excerpt,
        alternates: { canonical: page.path },
    };
}
export default async function GenericPage({ params }) {
    const { slug } = await params;
    const page = findPage(slug);
    if (!page)
        notFound();
    return (<>
      <PageHero title={page.title} lead={page.excerpt} crumbs={[{ label: 'Home', url: '/' }, { label: page.title }]} currentPath={page.path}/>
      <section className="section">
        <div className="container container--narrow entry-content">
          <RichText html={page.content} className=""/>
        </div>
      </section>
      <CtaSection />
    </>);
}
