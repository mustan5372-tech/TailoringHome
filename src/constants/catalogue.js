/**
 * Central Catalogue Constants & Category Taxonomies
 * Tailoring Home & Fabric Home
 *
 * Defines strictly partitioned category trees, badge options, and validation boundaries.
 * Prevents invalid cross-business category assignments.
 */

export const BUSINESS_TYPES = {
  TAILORING: 'tailoring',
  FABRIC: 'fabric',
};

// =============================================================================
// 1. TAILORING HOME CATEGORY TAXONOMY
// =============================================================================
export const TAILORING_CATEGORIES = [
  {
    id: 'bohra_menswear',
    label: "Bohra Men's Wear: Kurta, Saya & Izaar",
    group: 'Bohra Speciality',
    isSpecial: true,
    badgeVariant: 'gold',
    defaultBadge: 'Bohra Traditional',
    subcategories: [
      'Complete Ensemble',
      'Bespoke Kurta',
      'Flowing Saya',
      'Traditional Izaar',
      'Miqaat Wear',
    ],
  },
  {
    id: 'bohra_womenswear',
    label: "Bohra Women's Wear: Rida Crafting & Pardi",
    group: 'Bohra Speciality',
    isSpecial: true,
    badgeVariant: 'gold',
    defaultBadge: 'Community Speciality',
    subcategories: [
      'Bespoke Rida (Two-Piece)',
      'Pardi Tailoring',
      'Decorative Panels & Lace',
      'Ghagra Finishing',
      'Festive & Miqaat Ridas',
    ],
  },
  {
    id: 'school_uniforms',
    label: 'School Uniforms (MSB & ABN)',
    group: 'School Uniforms',
    isSpecial: true,
    badgeVariant: 'maroon',
    defaultBadge: 'Official Dress Code',
    subcategories: [
      'MSB Educational Institute',
      'Al Madrasa Tus Saifiya Tul Burhaniyah (ABN)',
    ],
  },
  {
    id: 'mens_wear',
    label: "Gentlemen's Suiting & Menswear",
    group: "Men's Formal",
    isSpecial: false,
    badgeVariant: 'chocolate',
    defaultBadge: "Gentlemen's Atelier",
    subcategories: [
      'Executive Two-Piece Suit',
      'Tailored Blazers & Coats',
      'Formal Dress Shirts',
      'Formal Trousers & Chinos',
      'Sherwanis & Traditional Coats',
    ],
  },
  {
    id: 'womens_wear',
    label: "Ladies' Couture & Tailoring",
    group: "Women's Couture",
    isSpecial: false,
    badgeVariant: 'maroon',
    defaultBadge: "Ladies' Couture",
    subcategories: [
      'Custom Blouse Stitching',
      'Occasion & Evening Dresses',
      'Traditional Kurtis & Suits',
      'Salwar Kameez Sets',
      'Fall, Pico & Saree Finishing',
    ],
  },
  {
    id: 'children_alterations',
    label: 'Youth Wear & Garment Alterations',
    group: 'Youth & Alterations',
    isSpecial: false,
    badgeVariant: 'chocolate',
    defaultBadge: 'Youth Atelier',
    subcategories: [
      "Boys' Traditional Attire",
      "Girls' Traditional Stitching",
      'Precision Size Alterations',
      'Garment Restyling & Repair',
      'Length & Fit Adjustments',
    ],
  },
];

// =============================================================================
// 2. FABRIC HOME CATEGORY TAXONOMY
// =============================================================================
export const FABRIC_CATEGORIES = [
  {
    id: 'bohra_fabrics',
    label: 'Bohra Speciality Fabrics',
    group: 'Bohra Speciality',
    isSpecial: true,
    badgeVariant: 'gold',
    defaultBadge: 'Featured Speciality',
    subcategories: [
      'Rida Fabrics & Jodi Prints',
      'Rida Panels, Chiffons & Laces',
      'Kurta-Saya Swiss Lawns',
      'Izaar Cotton Bottoms',
    ],
  },
  {
    id: 'school_uniform_fabrics',
    label: 'School Uniform Textiles (MSB & ABN)',
    group: 'Uniforms',
    isSpecial: true,
    badgeVariant: 'maroon',
    defaultBadge: 'Official Dress Code',
    subcategories: [
      'MSB Educational Institute Cloth',
      'ABN Academy Uniform Cloth',
      'Formal Uniform Suiting Blends',
    ],
  },
  {
    id: 'cottons',
    label: 'Egyptian & Pure Cottons',
    group: 'Natural Fibers',
    isSpecial: false,
    badgeVariant: 'chocolate',
    defaultBadge: '100% Pure Cotton',
    subcategories: [
      'Egyptian Giza Cotton',
      'High-Count Cambric',
      'Supima Cotton Yardage',
      'Voile & Fine Mulmul',
    ],
  },
  {
    id: 'silks',
    label: 'Heritage & Pure Silks',
    group: 'Heritage Silks',
    isSpecial: false,
    badgeVariant: 'gold',
    defaultBadge: 'Certified Pure Silk',
    subcategories: [
      'Pure Banarasi Katan Silk',
      'Raw Silk & Matka Silk',
      'Tussar & Chanderi Silk',
      'Mulberry Silk Crepe',
    ],
  },
  {
    id: 'linens',
    label: 'European & Irish Linens',
    group: 'Organic Flax',
    isSpecial: false,
    badgeVariant: 'chocolate',
    defaultBadge: 'Pure European Flax',
    subcategories: [
      'Pure Irish Flax Linen',
      'French Yarn-Dyed Linen',
      'Breathable Shirting Linen',
      'Heavy Suiting Linen',
    ],
  },
  {
    id: 'wools',
    label: 'Super 120s–160s Suiting Wools',
    group: 'Luxury Suiting',
    isSpecial: false,
    badgeVariant: 'dark',
    defaultBadge: 'Worsted Suiting Wool',
    subcategories: [
      'Super 120s All-Season Wool',
      'Super 140s Italian Worsted',
      'Super 160s Merino Wool',
      'Wool-Cashmere Blend',
    ],
  },
  {
    id: 'brocades',
    label: 'Heritage Brocades & Ornamental Weaves',
    group: 'Designer Weaves',
    isSpecial: false,
    badgeVariant: 'gold',
    defaultBadge: 'Artisanal Brocade',
    subcategories: [
      'Pure Gold Zari Brocade',
      'Floral Kadhwa Weave',
      'Intricate Tanchoi Silk',
      'Embossed Jacquard',
    ],
  },
  {
    id: 'linings',
    label: 'Micro-Velvets & Bemberg Linings',
    group: 'Linings & Accents',
    isSpecial: false,
    badgeVariant: 'chocolate',
    defaultBadge: 'Premium Lining',
    subcategories: [
      'Japanese Bemberg Cupro',
      'Plush Silk-Touch Micro-Velvet',
      'Anti-Static Satin Lining',
    ],
  },
];

// Badge Presets available in the Add/Edit forms
export const BADGE_OPTIONS = [
  { label: 'Featured Speciality', variant: 'gold' },
  { label: 'Bohra Traditional', variant: 'gold' },
  { label: 'Community Speciality', variant: 'gold' },
  { label: 'Official Dress Code', variant: 'maroon' },
  { label: "Gentlemen's Atelier", variant: 'chocolate' },
  { label: "Ladies' Couture", variant: 'maroon' },
  { label: 'Youth Atelier', variant: 'chocolate' },
  { label: 'Artisanal Weave', variant: 'gold' },
  { label: '100% Pure Natural', variant: 'chocolate' },
  { label: 'Boutique Collection', variant: 'gold' },
  { label: 'Sample Preview', variant: 'chocolate' },
];

// Field Validation Limits
export const VALIDATION_LIMITS = {
  TITLE_MIN_LENGTH: 3,
  TITLE_MAX_LENGTH: 120,
  DESCRIPTION_MIN_LENGTH: 10,
  DESCRIPTION_MAX_LENGTH: 2000,
  MAX_DETAILS_ITEMS: 10,
  MAX_TAGS: 10,
};

/**
 * Returns available categories for a given business scope.
 */
export const getCategoriesForBusiness = (business) => {
  return business === BUSINESS_TYPES.FABRIC ? FABRIC_CATEGORIES : TAILORING_CATEGORIES;
};

/**
 * Resolves a category definition by ID and business scope.
 */
export const getCategoryById = (business, categoryId) => {
  const list = getCategoriesForBusiness(business);
  return list.find((cat) => cat.id === categoryId) || null;
};

/**
 * Validates whether a category ID belongs to the given business scope.
 */
export const isValidCategoryForBusiness = (business, categoryId) => {
  return Boolean(getCategoryById(business, categoryId));
};
