import type { SiteInfo } from './types';
import type { ClinicInfo } from './types';
import type { DoctorInfo } from './types';
import type { HeroInfo } from './types';
import type { PhilosophyInfo } from './types';
import type { FooterInfo } from './types';
import type { Navigation } from './types';
import type { PluginSettings } from './types';

export const site: SiteInfo = {
  "name": "Ma Lumière",
  "tagline": "Skin, hair and laser clinic in Mira Road East, serving Mira Bhayander.",
  "homeUrl": "/",
  "restUrl": "/wp-json/ml-clinic/v1/",
  "adminUrl": "/wp-admin/",
  "loginUrl": "/wp-login.php",
  "timezone": "+00:00",
  "uploadsBaseUrl": "/wp-content/uploads",
  "uploadsBaseDir": "C:\\xampp\\htdocs\\malumere/wp-content/uploads"
};

export const clinic: ClinicInfo = {
  "name": "MA LUMIÈRE",
  "address": "Shop No. 117, 1st Floor, Ma Lumière Clinic, Vasudev Sky High, Kanakia Road, Beverly Park, Mira Road East, Maharashtra 401105, India",
  "addressAlt": "Shop no. 117 1st floor Ma lumiere clinic , Vasudev sky high , Kanakia  Rd, Om Ram Sagar phase 1 . beverly park, mira rd east 401105",
  "phone": "+91 99878 02355",
  "phoneHref": "+919987802355",
  "email": "malumiere2026@gmail.com",
  "whatsapp": "9987802355",
  "hours": "Tuesday – Saturday · 12:00 pm – 9:00 pm\nSunday · 12:00 pm – 5:00 pm\nMonday · Closed",
  "directionsUrl": "https://www.google.com/maps/dir/?api=1&destination=Shop%20No.%20117%2C%201st%20Floor%2C%20Ma%20Lumi%C3%A8re%20Clinic%2C%20Vasudev%20Sky%20High%2C%20Kanakia%20Road%2C%20Beverly%20Park%2C%20Mira%20Road%20East%2C%20Maharashtra%20401105%2C%20India",
  "gbpUrl": "",
  "socials": {}
};

export const doctor: DoctorInfo = {
  "name": "Dr. Rishita Ray",
  "qualifications": "Founder & Aesthetic Physician, Ma Lumière",
  "bio": "<p>I believe good aesthetic care begins with understanding the skin — not simply choosing a procedure.</p><p>I am Dr. Rishita Ray, an Aesthetic Physician with a background in modern aesthetic medicine and a special interest in skin health, acne, acne scarring and pigmentation.</p><p>My approach brings together medical understanding, clinical assessment and aesthetic precision. From managing persistent skin concerns to planning advanced aesthetic treatments, I believe every face and every skin type deserves an individualised approach.</p><p>At Ma Lumière, I founded the clinic around a simple philosophy: diagnosis first, procedures second.</p><p>I believe in understanding the underlying concern, setting realistic expectations and recommending treatments based on individual needs — never procedures for the sake of procedures.</p><p>Whether the goal is healthier skin, improved texture, scar management or subtle facial rejuvenation, my focus is on thoughtful treatment planning, natural-looking outcomes and care that evolves with you.</p><p>Because good aesthetic medicine isn’t about changing who you are. It’s about helping you feel comfortable in your own skin.</p>",
  "expertise": [],
  "image": "/uploads/2026/11/DR-IMAGE-1-900x1100.jpeg"
};

export const hero: HeroInfo = {
  "eyebrow": "PERSONALISED AESTHETIC & SKIN CARE",
  "title": "Personalised Aesthetic Medicine. Beautifully, Scientifically.",
  "text": "Medical-grade aesthetic care, tailored to your skin, your concerns and your long-term goals.",
  "primaryCta": "Book a Consultation",
  "primaryUrl": "",
  "secondaryCta": "Explore Treatments",
  "secondaryUrl": "",
  "image": "/assets/images/hero.jpg",
  "background": "/assets/images/hero-bg.jpg"
};

export const philosophy: PhilosophyInfo = {
  "quote": "Your skin deserves more than a routine. It deserves a plan.",
  "body": "Beautiful skin begins with understanding — exactly how your skin behaves, what it has been through, and what it needs going forward. At Ma Lumière, every journey starts with a conversation and a careful assessment, then develops into a plan built around you."
};

export const footer: FooterInfo = {
  "about": "SKIN | HAIR | LASER"
};

export const navigation: Navigation = {
  "primary": [
    {
      "id": 22,
      "label": "Home",
      "url": "/",
      "parent": 0,
      "order": 1,
      "object": "page",
      "objectId": 6
    },
    {
      "id": 17,
      "label": "About",
      "url": "/about/",
      "parent": 0,
      "order": 2,
      "object": "page",
      "objectId": 7
    },
    {
      "id": 18,
      "label": "Treatments",
      "url": "/treatments/",
      "parent": 0,
      "order": 3,
      "object": "page",
      "objectId": 8
    },
    {
      "id": 20,
      "label": "FAQs",
      "url": "/faqs/",
      "parent": 0,
      "order": 4,
      "object": "page",
      "objectId": 11
    },
    {
      "id": 21,
      "label": "Contact",
      "url": "/contact/",
      "parent": 0,
      "order": 5,
      "object": "page",
      "objectId": 10
    }
  ],
  "footer": [
    {
      "id": 23,
      "label": "About",
      "url": "/about/",
      "parent": 0,
      "order": 1,
      "object": "page",
      "objectId": 7
    },
    {
      "id": 24,
      "label": "Treatments",
      "url": "/treatments/",
      "parent": 0,
      "order": 2,
      "object": "page",
      "objectId": 8
    },
    {
      "id": 25,
      "label": "Contact",
      "url": "/contact/",
      "parent": 0,
      "order": 3,
      "object": "page",
      "objectId": 10
    }
  ]
};

export const pluginSettings: PluginSettings = {
  "clinic": {
    "clinic_name": "Ma Lumière Clinic",
    "address": "Shop no. 117 1st floor Ma lumiere clinic , Vasudev sky high , Kanakia  Rd, Om Ram Sagar phase 1 . beverly park, mira rd east 401105",
    "phone": "9987802355",
    "email": "malumiere2026@gmail.com",
    "website": "",
    "logo_id": 0
  },
  "doctor": {
    "doctor_name": "Dr. Rishita Ray",
    "designation": "Founder & Aesthetic Physician",
    "registration_no": "",
    "signature_id": 0
  },
  "appointments": {
    "appointment_duration": 30,
    "opening_time": "09:00",
    "closing_time": "17:00",
    "working_days": [],
    "booking_buffer": 15,
    "days": {
      "mon": {
        "enabled": 1,
        "open": "12:00",
        "close": "21:00"
      },
      "tue": {
        "enabled": 1,
        "open": "12:00",
        "close": "21:00"
      },
      "wed": {
        "enabled": 1,
        "open": "09:00",
        "close": "17:00"
      },
      "thu": {
        "enabled": 1,
        "open": "09:00",
        "close": "17:00"
      },
      "fri": {
        "enabled": 1,
        "open": "09:00",
        "close": "17:00"
      },
      "sat": {
        "enabled": 1,
        "open": "09:00",
        "close": "17:00"
      },
      "sun": {
        "enabled": 0,
        "open": "09:00",
        "close": "14:00"
      }
    },
    "max_advance_days": 30,
    "default_doctor": 0,
    "break_start": "15:15",
    "break_end": "15:30"
  },
  "email": {
    "sender_name": "",
    "sender_email": "",
    "appointment_reminders": 1,
    "followup_reminders": 1,
    "invoice_emails": 1
  },
  "billing": {
    "currency": "INR",
    "tax_enabled": 0,
    "tax_percent": 0,
    "invoice_prefix": "ML-INV-",
    "consultation_fee": 450,
    "prescription_fee": 1,
    "razorpay": {
      "mode": "live",
      "key_id": "",
      "key_secret": ""
    }
  },
  "privacy": {
    "delete_on_uninstall": 0
  },
  "portal": {
    "page_id": 0
  }
};
