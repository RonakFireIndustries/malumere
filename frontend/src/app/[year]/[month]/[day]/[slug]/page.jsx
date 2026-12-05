import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CtaSection, PageHero, RichText } from '@/components/common';
import Icon from '@/components/Icon';
import { posts } from '@/data';

const DEFAULT_OG_IMAGE = '/assets/images/hero.jpg';

function findPost(params) {
    const target = `/${params.year}/${params.month}/${params.day}/${params.slug}/`;
    return posts.find((post) => post.path === target);
}
export async function generateMetadata({ params }) {
    const resolved = await params;
    const post = findPost(resolved);
    if (!post)
        return {};
    const image = post.image || post.featuredImage || DEFAULT_OG_IMAGE;
    const description = post.seo.description || post.excerpt;
    return {
        title: post.seo.title || post.title,
        description,
        alternates: { canonical: post.path },
        openGraph: {
            type: 'article',
            title: post.title,
            description,
            publishedTime: post.date,
            url: post.path,
            images: [{ url: image, width: 1200, height: 630, alt: post.title }],
        },
        twitter: {
            card: 'summary_large_image',
            title: post.title,
            description,
            images: [image],
        },
    };
}
export async function generateStaticParams() {
    return posts.map((post) => {
        const [, year, month, day, slug] = post.path.split('/');
        return { year, month, day, slug };
    });
}
export default async function BlogPostPage({ params }) {
    const resolved = await params;
    const post = findPost(resolved);
    if (!post)
        notFound();
    const others = posts.filter((item) => item.id !== post.id).slice(0, 2);
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.ma-lumiere.in').replace(/\/$/, '');
    const image = post.image || post.featuredImage || DEFAULT_OG_IMAGE;
    const imageUrl = image.startsWith('http') ? image : `${siteUrl}${image}`;
    const blogPostingSchema = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.seo?.description || post.excerpt,
        datePublished: post.date,
        dateModified: post.modified || post.date,
        mainEntityOfPage: `${siteUrl}${post.path}`,
        image: [imageUrl],
        author: {
            '@type': 'Physician',
            name: 'Dr. Rishita Ray',
            url: `${siteUrl}/about/`,
        },
        publisher: {
            '@type': 'Organization',
            name: 'Ma Lumière',
            logo: { '@type': 'ImageObject', url: `${siteUrl}/assets/images/logo-mark.png` },
        },
    };
    return (<>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(blogPostingSchema).replace(/</g, '\\u003c') }} />
      <PageHero title={post.title} lead={post.excerpt} crumbs={[{ label: 'Home', url: '/' }, { label: 'Blog', url: '/blog/' }, { label: post.title }]} currentPath={post.path}/>

      <article className="section">
        <div className="container container--narrow">
          <p className="post-card__meta">
            <span>{post.dateLabel}</span>
            <span>By {post.author}</span>
            <span>{post.readingTime} min read</span>
          </p>
          <RichText html={post.content}/>

          <div className="blog-post__footer">
            <Link className="link-arrow" href="/blog/">
              <Icon name="arrow-left" size={18}/>
              All articles
            </Link>
          </div>
        </div>
      </article>

      {others.length > 0 && (<section className="section section--champagne">
          <div className="container">
            <h2 className="section__title section__head--center">Keep reading</h2>
            <div className="posts-grid">
              {others.map((item) => (<article className="card" key={item.id} data-reveal="up">
                  <div className="card__body">
                    <p className="post-card__meta">{item.dateLabel}</p>
                    <h3 className="card__title"><Link href={item.path}>{item.title}</Link></h3>
                    <p className="card__excerpt">{item.excerpt}</p>
                  </div>
                </article>))}
            </div>
          </div>
        </section>)}

      <CtaSection />
    </>);
}
