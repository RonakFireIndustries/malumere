export interface Seo {
  title: string;
  description: string;
  focusKeyword: string;
}

export interface Term {
  id: number;
  name: string;
  slug: string;
  description: string;
  count: number;
  url: string;
}

export interface SiteInfo {
  name: string;
  tagline: string;
  homeUrl: string;
  restUrl: string;
  adminUrl: string;
  loginUrl: string;
  timezone: string;
  uploadsBaseUrl: string;
  uploadsBaseDir: string;
}

export interface ClinicInfo {
  name: string;
  address: string;
  addressAlt: string;
  phone: string;
  phoneHref: string;
  email: string;
  whatsapp: string;
  hours: string;
  directionsUrl: string;
  gbpUrl: string;
  socials: Record<string, string>;
}

export interface DoctorInfo {
  name: string;
  qualifications: string;
  bio: string;
  expertise: string[];
  image: string;
}

export interface HeroInfo {
  eyebrow: string;
  title: string;
  text: string;
  primaryCta: string;
  primaryUrl: string;
  secondaryCta: string;
  secondaryUrl: string;
  image: string;
  background: string;
}

export interface PhilosophyInfo {
  quote: string;
  body: string;
}

export interface FooterInfo {
  about: string;
}

export interface MenuItem {
  id: number;
  label: string;
  url: string;
  parent: number;
  order: number;
  object: string;
  objectId: number;
}

export interface Navigation {
  primary: MenuItem[];
  footer: MenuItem[];
}

export interface PluginSettings {
  clinic: Record<string, unknown>;
  doctor: Record<string, unknown>;
  appointments: {
    appointment_duration: number;
    opening_time: string;
    closing_time: string;
    working_days: unknown[];
    booking_buffer: number;
    days: Record<string, { enabled: number; open: string; close: string }>;
    max_advance_days: number;
    default_doctor: number;
    break_start: string;
    break_end: string;
  };
  email: Record<string, unknown>;
  billing: {
    currency: string;
    tax_enabled: number;
    tax_percent: number;
    invoice_prefix: string;
    consultation_fee: number;
    prescription_fee: number;
    razorpay: { mode: string; key_id: string; key_secret: string };
  };
  privacy: Record<string, unknown>;
  portal: { page_id: number };
}

export interface PageData {
  id: number;
  slug: string;
  path: string;
  title: string;
  excerpt: string;
  content: string;
  rawContent: string;
  template: string;
  seo: Seo;
}

export interface TreatmentFaq {
  question: string;
  answer: string;
}

export interface Treatment {
  id: number;
  slug: string;
  path: string;
  title: string;
  content: string;
  short: string;
  intro: string;
  overview: string;
  suitable: string;
  concerns: string;
  process: string;
  sessions: string;
  downtime: string;
  results: string;
  pre: string;
  post: string;
  faqs: TreatmentFaq[];
  relatedIds: number[];
  categories: Term[];
  image: string;
  imageFallback: string;
  thumbnailId: number;
  imageSizes: Record<string, string>;
  seo: Seo;
}

export interface Faq {
  id: number;
  slug: string;
  question: string;
  answer: string;
  topics: Term[];
}

export interface Post {
  id: number;
  slug: string;
  path: string;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  dateLabel: string;
  author: string;
  readingTime: number;
  categories: Term[];
  tags: Term[];
  thumbnailId: number;
  image: string;
  imageSizes: Record<string, string>;
  seo: Seo;
}

export interface BeforeAfter {
  id: number;
  slug: string;
  path: string;
  title: string;
  content: string;
  treatment: string;
  beforeId: number;
  afterId: number;
  before: string;
  after: string;
  hasImages: boolean;
  categories: Term[];
}

export interface Attachment {
  id: number;
  slug: string;
  title: string;
  alt: string;
  url: string;
  file: string;
  deployed: boolean;
  sizes: Record<string, string>;
}
