import type { PageData } from './types';

export type PageTemplate = 'front-page' | 'about' | 'treatments' | 'appointment' | 'contact' | 'faqs' | 'blog' | 'local-hub' | 'default';

export const pages: PageData[] = [
  {
    "id": 2,
    "slug": "sample-page",
    "path": "/sample-page/",
    "title": "Sample Page",
    "excerpt": "",
    "content": "\n<p class=\"wp-block-paragraph\">This is an example page. It&#8217;s different from a blog post because it will stay in one place and will show up in your site navigation (in most themes). Most people start with an About page that introduces them to potential site visitors. It might say something like this:</p>\n\n\n\n<blockquote class=\"wp-block-quote is-layout-flow wp-block-quote-is-layout-flow\">\n\n<p class=\"wp-block-paragraph\">Hi there! I&#8217;m a bike messenger by day, aspiring actor by night, and this is my website. I live in Los Angeles, have a great dog named Jack, and I like pi&#241;a coladas. (And gettin&#8217; caught in the rain.)</p>\n\n</blockquote>\n\n\n\n<p class=\"wp-block-paragraph\">&#8230;or something like this:</p>\n\n\n\n<blockquote class=\"wp-block-quote is-layout-flow wp-block-quote-is-layout-flow\">\n\n<p class=\"wp-block-paragraph\">The XYZ Doohickey Company was founded in 1971, and has been providing quality doohickeys to the public ever since. Located in Gotham City, XYZ employs over 2,000 people and does all kinds of awesome things for the Gotham community.</p>\n\n</blockquote>\n\n\n\n<p class=\"wp-block-paragraph\">As a new WordPress user, you should go to <a href=\"/wp-admin/\">your dashboard</a> to delete this page and create new pages for your content. Have fun!</p>\n",
    "rawContent": "<!-- wp:paragraph -->\n<p>This is an example page. It's different from a blog post because it will stay in one place and will show up in your site navigation (in most themes). Most people start with an About page that introduces them to potential site visitors. It might say something like this:</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:quote -->\n<blockquote class=\"wp-block-quote\">\n<!-- wp:paragraph -->\n<p>Hi there! I'm a bike messenger by day, aspiring actor by night, and this is my website. I live in Los Angeles, have a great dog named Jack, and I like pi&#241;a coladas. (And gettin' caught in the rain.)</p>\n<!-- /wp:paragraph -->\n</blockquote>\n<!-- /wp:quote -->\n\n<!-- wp:paragraph -->\n<p>...or something like this:</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:quote -->\n<blockquote class=\"wp-block-quote\">\n<!-- wp:paragraph -->\n<p>The XYZ Doohickey Company was founded in 1971, and has been providing quality doohickeys to the public ever since. Located in Gotham City, XYZ employs over 2,000 people and does all kinds of awesome things for the Gotham community.</p>\n<!-- /wp:paragraph -->\n</blockquote>\n<!-- /wp:quote -->\n\n<!-- wp:paragraph -->\n<p>As a new WordPress user, you should go to <a href=\"/wp-admin/\">your dashboard</a> to delete this page and create new pages for your content. Have fun!</p>\n<!-- /wp:paragraph -->",
    "template": "default",
    "seo": {
      "title": "",
      "description": "",
      "focusKeyword": ""
    }
  },
  {
    "id": 6,
    "slug": "home",
    "path": "/",
    "title": "Home",
    "excerpt": "",
    "content": "",
    "rawContent": "",
    "template": "",
    "seo": {
      "title": "Ma Lumière | Skin & Aesthetic Clinic in Mira Road East",
      "description": "Ma Lumière is a medical skin and aesthetic care clinic in Mira Road East, offering consultations for acne, pigmentation, hair loss and injectables.",
      "focusKeyword": "skin clinic Mira Road East"
    }
  },
  {
    "id": 7,
    "slug": "about",
    "path": "/about/",
    "title": "About",
    "excerpt": "",
    "content": "",
    "rawContent": "",
    "template": "page-templates/page-about.php",
    "seo": {
      "title": "About Ma Lumière | Aesthetic Physician in Mira Road",
      "description": "Learn about Ma Lumière in Mira Road East: a medical skin and aesthetic care clinic led by an Aesthetic Physician, focused on consultation-led care.",
      "focusKeyword": "aesthetic physician Mira Road"
    }
  },
  {
    "id": 8,
    "slug": "treatments",
    "path": "/treatments/",
    "title": "Treatments",
    "excerpt": "",
    "content": "",
    "rawContent": "",
    "template": "page-templates/page-treatments.php",
    "seo": {
      "title": "Skin Treatments in Mira Road | Ma Lumière",
      "description": "Explore medical skin, hair, laser and injectable treatments at Ma Lumière in Mira Road East. Every plan begins with a private consultation.",
      "focusKeyword": "skin treatments Mira Road"
    }
  },
  {
    "id": 9,
    "slug": "book-consultation",
    "path": "/book-consultation/",
    "title": "Book Consultation",
    "excerpt": "",
    "content": "",
    "rawContent": "",
    "template": "page-templates/page-appointment.php",
    "seo": {
      "title": "Book a Skin Consultation in Mira Road | Ma Lumière",
      "description": "Book a consultation at Ma Lumière, a medical skin and aesthetic care clinic in Mira Road East. Choose a time that suits you or contact the clinic directly.",
      "focusKeyword": "book skin consultation Mira Road"
    }
  },
  {
    "id": 10,
    "slug": "contact",
    "path": "/contact/",
    "title": "Contact",
    "excerpt": "",
    "content": "",
    "rawContent": "",
    "template": "page-templates/page-contact.php",
    "seo": {
      "title": "Contact Ma Lumière | Skin Clinic in Mira Road East",
      "description": "Find Ma Lumière in Mira Road East, Maharashtra 401105. Call, message or use the directions link to plan your visit to the clinic.",
      "focusKeyword": "contact skin clinic Mira Road"
    }
  },
  {
    "id": 11,
    "slug": "faqs",
    "path": "/faqs/",
    "title": "FAQs",
    "excerpt": "",
    "content": "",
    "rawContent": "",
    "template": "page-templates/page-faq.php",
    "seo": {
      "title": "Skin Treatment FAQs | Ma Lumière, Mira Road",
      "description": "Answers to common questions about skin consultations, acne, pigmentation, hair loss, laser treatments and visiting Ma Lumière in Mira Road East.",
      "focusKeyword": "skin treatment FAQs Mira Road"
    }
  },
  {
    "id": 12,
    "slug": "blog",
    "path": "/blog/",
    "title": "Blog",
    "excerpt": "",
    "content": "",
    "rawContent": "",
    "template": "",
    "seo": {
      "title": "Skin Care Journal | Ma Lumière, Mira Road",
      "description": "Educational articles from Ma Lumière about acne, acne scars, pigmentation, hair loss, injectables, preparation and aftercare.",
      "focusKeyword": "skin care education Mira Road"
    }
  },
  {
    "id": 109,
    "slug": "skin-clinic-mira-bhayander",
    "path": "/skin-clinic-mira-bhayander/",
    "title": "Skin Clinic in Mira Bhayander",
    "excerpt": "A skin, hair and laser clinic in Mira Road East, serving Mira Bhayander — face treatments, acne and pigmentation care, laser hair reduction and more.",
    "content": "<p><strong>Ma Lumière</strong> is a skin, hair and laser clinic in Mira Road East, a short drive from Bhayander East, Bhayander West and Kashimira. If you have been searching for a skin clinic in Mira Bhayander — or for a face treatment planned around your skin rather than chosen from a menu — this page explains what we do and how to begin.</p>\n<h2>A skin clinic for Mira Road and Bhayander</h2>\n<p>Ma Lumière was founded on a simple principle: diagnosis first, procedures second. Before any treatment is recommended, we assess your skin, ask about your history, and talk through what can realistically change. That conversation matters more than the device used afterwards.</p>\n<p>Patients travel to the clinic from across Mira Road, Bhayander, Kashimira, Dahisar, Borivali and Thane. Some are managing a long-term concern such as acne or pigmentation. Others want to prepare for a wedding, address the first signs of ageing, or simply understand why their skin has changed.</p>\n<h2>Face treatments in Mira Bhayander</h2>\n<p>Most face treatments begin with the same question: what is actually happening in the skin? Once that is clear, a plan may include medical acne care, acne scar treatment, pigmentation correction, skin rejuvenation, or a combination staged over several visits.</p>\n<p>Facial rejuvenation is planned around your features and your comfort level. The aim is a fresher, healthier version of your own face — not a different one. Where a concern is better managed with skincare, lifestyle changes or time, we will say so rather than add another procedure.</p>\n<h2>Skin concerns we treat</h2>\n<ul>\n<li>Active acne, recurring breakouts and hormonal patterns</li>\n<li>Acne scars, textural changes and enlarged pores</li>\n<li>Pigmentation, melasma and uneven skin tone</li>\n<li>Dullness, tired-looking skin and uneven texture</li>\n<li>Fine lines and early signs of ageing</li>\n<li>Moles, skin tags and other small skin lesions</li>\n<li>Excessive sweating (hyperhidrosis)</li>\n</ul>\n<h2>Laser hair reduction and hair loss</h2>\n<p>Laser hair reduction is available for women and men, with a patch test and a realistic session plan agreed in advance. Hair loss and thinning are assessed differently: we look at pattern, scalp health and possible contributing factors before discussing treatment.</p>\n<h2>What happens at your first consultation</h2>\n<p>Your first visit is a private consultation, not a sales appointment. We review your skin and medical history, discuss what has and has not worked, and explain the options that fit your concern. You will leave with a clear plan, an idea of how many sessions may be needed, and the cost before anything begins.</p>\n<p>If a treatment is not appropriate for you, we will tell you. If a concern needs a different specialist, we will say that too.</p>\n<h2>Fees and realistic expectations</h2>\n<p>Costs depend on the treatment, the area being treated and the number of sessions. You will receive a quotation after your consultation, with no obligation to proceed. Skin treatments rarely produce instant, permanent results; we will explain the likely timeline, the maintenance involved and the limits of what can be achieved.</p>\n<h2>Book a consultation in Mira Road East</h2>\n<p>The clinic is on the first floor of Vasudev Sky High, Kanakia Road, Beverly Park, Mira Road East, 401105. Consultations are by appointment, Tuesday to Sunday. To book, call the clinic or use the appointment page. If you are travelling from Bhayander, allow a little extra time during peak hours.</p>\n",
    "rawContent": "<p><strong>Ma Lumière</strong> is a skin, hair and laser clinic in Mira Road East, a short drive from Bhayander East, Bhayander West and Kashimira. If you have been searching for a skin clinic in Mira Bhayander — or for a face treatment planned around your skin rather than chosen from a menu — this page explains what we do and how to begin.</p>\n\n<h2>A skin clinic for Mira Road and Bhayander</h2>\n<p>Ma Lumière was founded on a simple principle: diagnosis first, procedures second. Before any treatment is recommended, we assess your skin, ask about your history, and talk through what can realistically change. That conversation matters more than the device used afterwards.</p>\n<p>Patients travel to the clinic from across Mira Road, Bhayander, Kashimira, Dahisar, Borivali and Thane. Some are managing a long-term concern such as acne or pigmentation. Others want to prepare for a wedding, address the first signs of ageing, or simply understand why their skin has changed.</p>\n\n<h2>Face treatments in Mira Bhayander</h2>\n<p>Most face treatments begin with the same question: what is actually happening in the skin? Once that is clear, a plan may include medical acne care, acne scar treatment, pigmentation correction, skin rejuvenation, or a combination staged over several visits.</p>\n<p>Facial rejuvenation is planned around your features and your comfort level. The aim is a fresher, healthier version of your own face — not a different one. Where a concern is better managed with skincare, lifestyle changes or time, we will say so rather than add another procedure.</p>\n\n<h2>Skin concerns we treat</h2>\n<ul>\n<li>Active acne, recurring breakouts and hormonal patterns</li>\n<li>Acne scars, textural changes and enlarged pores</li>\n<li>Pigmentation, melasma and uneven skin tone</li>\n<li>Dullness, tired-looking skin and uneven texture</li>\n<li>Fine lines and early signs of ageing</li>\n<li>Moles, skin tags and other small skin lesions</li>\n<li>Excessive sweating (hyperhidrosis)</li>\n</ul>\n\n<h2>Laser hair reduction and hair loss</h2>\n<p>Laser hair reduction is available for women and men, with a patch test and a realistic session plan agreed in advance. Hair loss and thinning are assessed differently: we look at pattern, scalp health and possible contributing factors before discussing treatment.</p>\n\n<h2>What happens at your first consultation</h2>\n<p>Your first visit is a private consultation, not a sales appointment. We review your skin and medical history, discuss what has and has not worked, and explain the options that fit your concern. You will leave with a clear plan, an idea of how many sessions may be needed, and the cost before anything begins.</p>\n<p>If a treatment is not appropriate for you, we will tell you. If a concern needs a different specialist, we will say that too.</p>\n\n<h2>Fees and realistic expectations</h2>\n<p>Costs depend on the treatment, the area being treated and the number of sessions. You will receive a quotation after your consultation, with no obligation to proceed. Skin treatments rarely produce instant, permanent results; we will explain the likely timeline, the maintenance involved and the limits of what can be achieved.</p>\n\n<h2>Book a consultation in Mira Road East</h2>\n<p>The clinic is on the first floor of Vasudev Sky High, Kanakia Road, Beverly Park, Mira Road East, 401105. Consultations are by appointment, Tuesday to Sunday. To book, call the clinic or use the appointment page. If you are travelling from Bhayander, allow a little extra time during peak hours.</p>",
    "template": "page-templates/page-mira-bhayander.php",
    "seo": {
      "title": "Skin Clinic in Mira Road & Bhayander | Ma Lumière",
      "description": "Ma Lumière is a skin and aesthetic care clinic in Mira Road East serving Mira Road, Bhayander and nearby Western Railway locations. Book a consultation.",
      "focusKeyword": "skin clinic Mira Bhayander"
    }
  }
];

export const pageBySlug: Record<string, PageData> = Object.fromEntries(pages.map((page) => [page.slug, page]));

export const pageByPath: Record<string, PageData> = Object.fromEntries(pages.map((page) => [page.path, page]));
