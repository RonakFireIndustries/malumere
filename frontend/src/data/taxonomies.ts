import type { Term } from './types';

export const taxonomies: Record<string, Term[]> = {
  "treatment_category": [
    {
      "id": 2,
      "name": "Acne & Acne Scars",
      "slug": "acne-acne-scars",
      "description": "",
      "count": 2,
      "url": "/treatment-type/acne-acne-scars/"
    },
    {
      "id": 11,
      "name": "Botox & Injectables",
      "slug": "injectables-facial-contouring",
      "description": "",
      "count": 1,
      "url": "/treatment-type/injectables-facial-contouring/"
    },
    {
      "id": 5,
      "name": "Hair Loss & Hair Thinning",
      "slug": "hair-loss-hair-thinning",
      "description": "",
      "count": 1,
      "url": "/treatment-type/hair-loss-hair-thinning/"
    },
    {
      "id": 10,
      "name": "Healthy Aging & Skin Rejuvenation",
      "slug": "healthy-aging-skin-rejuvenation",
      "description": "",
      "count": 1,
      "url": "/treatment-type/healthy-aging-skin-rejuvenation/"
    },
    {
      "id": 7,
      "name": "Laser Hair Reduction",
      "slug": "laser-hair-reduction",
      "description": "",
      "count": 1,
      "url": "/treatment-type/laser-hair-reduction/"
    },
    {
      "id": 9,
      "name": "Laser Tattoo Removal",
      "slug": "laser-tattoo-removal",
      "description": "",
      "count": 1,
      "url": "/treatment-type/laser-tattoo-removal/"
    },
    {
      "id": 12,
      "name": "Other Concerns We Treat",
      "slug": "other-concerns-we-treat",
      "description": "",
      "count": 7,
      "url": "/treatment-type/other-concerns-we-treat/"
    },
    {
      "id": 8,
      "name": "Pigmentation & Uneven Skin Tone",
      "slug": "pigmentation-uneven-skin-tone",
      "description": "",
      "count": 1,
      "url": "/treatment-type/pigmentation-uneven-skin-tone/"
    },
    {
      "id": 6,
      "name": "Pre-Wedding Skin Preparation",
      "slug": "pre-wedding-skin-preparation",
      "description": "",
      "count": 1,
      "url": "/treatment-type/pre-wedding-skin-preparation/"
    }
  ],
  "faq_topic": [],
  "category": [
    {
      "id": 16,
      "name": "Aftercare & Recovery",
      "slug": "aftercare-recovery",
      "description": "Aftercare advice for laser, facial, and skin treatments, including what to use, what to pause, and when to call the clinic.",
      "count": 1,
      "url": "/category/aftercare-recovery/"
    },
    {
      "id": 15,
      "name": "Consultation & Planning",
      "slug": "consultation-planning",
      "description": "What to expect from a skin consultation and how personalised treatment plans are built at Ma Lumière.",
      "count": 2,
      "url": "/category/consultation-planning/"
    },
    {
      "id": 14,
      "name": "Laser & Hair Removal",
      "slug": "laser-hair-removal",
      "description": "Practical guides to laser hair reduction, hair removal, and treatment planning at Ma Lumière in Mira Road East.",
      "count": 1,
      "url": "/category/laser-hair-removal/"
    },
    {
      "id": 1,
      "name": "Uncategorized",
      "slug": "uncategorized",
      "description": "",
      "count": 1,
      "url": "/category/uncategorized/"
    }
  ],
  "post_tag": [
    {
      "id": 22,
      "name": "Aesthetic Clinic",
      "slug": "aesthetic-clinic",
      "description": "",
      "count": 1,
      "url": "/tag/aesthetic-clinic/"
    },
    {
      "id": 20,
      "name": "Hair Removal",
      "slug": "hair-removal",
      "description": "",
      "count": 1,
      "url": "/tag/hair-removal/"
    },
    {
      "id": 25,
      "name": "Laser Aftercare",
      "slug": "laser-aftercare",
      "description": "",
      "count": 1,
      "url": "/tag/laser-aftercare/"
    },
    {
      "id": 17,
      "name": "Laser Hair Reduction",
      "slug": "laser-hair-reduction",
      "description": "",
      "count": 1,
      "url": "/tag/laser-hair-reduction/"
    },
    {
      "id": 18,
      "name": "Laser Hair Removal",
      "slug": "laser-hair-removal",
      "description": "",
      "count": 1,
      "url": "/tag/laser-hair-removal/"
    },
    {
      "id": 29,
      "name": "Mira Bhayander",
      "slug": "mira-bhayander",
      "description": "",
      "count": 1,
      "url": "/tag/mira-bhayander/"
    },
    {
      "id": 19,
      "name": "Mira Road",
      "slug": "mira-road",
      "description": "",
      "count": 3,
      "url": "/tag/mira-road/"
    },
    {
      "id": 24,
      "name": "Post-Treatment Care",
      "slug": "post-treatment-care",
      "description": "",
      "count": 1,
      "url": "/tag/post-treatment-care/"
    },
    {
      "id": 23,
      "name": "Skin Analysis",
      "slug": "skin-analysis",
      "description": "",
      "count": 1,
      "url": "/tag/skin-analysis/"
    },
    {
      "id": 26,
      "name": "Skin Barrier",
      "slug": "skin-barrier",
      "description": "",
      "count": 1,
      "url": "/tag/skin-barrier/"
    },
    {
      "id": 21,
      "name": "Skin Consultation",
      "slug": "skin-consultation",
      "description": "",
      "count": 2,
      "url": "/tag/skin-consultation/"
    },
    {
      "id": 27,
      "name": "Sunscreen",
      "slug": "sunscreen",
      "description": "",
      "count": 1,
      "url": "/tag/sunscreen/"
    }
  ]
};

export const treatmentCategories: Term[] = taxonomies['treatment_category'] ?? [];

export const blogCategories: Term[] = taxonomies['category'] ?? [];

export const blogTags: Term[] = taxonomies['post_tag'] ?? [];
