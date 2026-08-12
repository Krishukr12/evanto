/** Wedding Planning Studio — static catalog (API-ready reference data). */

export type StudioStyle = 'traditional' | 'modern' | 'minimal' | 'luxury' | 'floral' | 'vintage' | 'destination';
export type VenueType = 'indoor' | 'outdoor' | 'both';
export type StudioSeason = 'spring' | 'summer' | 'monsoon' | 'winter';

export interface StudioTheme {
  id: string;
  name: string;
  slug: string;
  description: string;
  coverImage: string;
  style: StudioStyle;
  venueType: VenueType;
  season: StudioSeason[];
  colors: string[];
  budgetMin: number;
  budgetMax: number;
  tags: string[];
  region?: string;
  heroImage: string;
  gallery: string[];
  sections: {
    stage: string[];
    mandap: string[];
    entrance: string[];
    dining: string[];
    lighting: string[];
    floral: string[];
    seating: string[];
  };
  notes: string;
}

export interface StudioPalette {
  id: string;
  name: string;
  colors: string[];
  mood: string;
  style: StudioStyle;
}

export interface StudioInspiration {
  id: string;
  title: string;
  imageUrl: string;
  collection: InspirationCollection;
  themeIds: string[];
  style: StudioStyle;
  venueType: VenueType;
  colors: string[];
  budgetImpact: number;
  tags: string[];
}

export type InspirationCollection =
  | 'stage'
  | 'mandap'
  | 'entrance'
  | 'lighting'
  | 'floral'
  | 'dining'
  | 'reception'
  | 'couple-stage';

export const INSPIRATION_COLLECTIONS: { id: InspirationCollection; label: string }[] = [
  { id: 'stage', label: 'Stage' },
  { id: 'mandap', label: 'Mandap' },
  { id: 'entrance', label: 'Entrance' },
  { id: 'lighting', label: 'Lighting' },
  { id: 'floral', label: 'Floral' },
  { id: 'dining', label: 'Dining' },
  { id: 'reception', label: 'Reception' },
  { id: 'couple-stage', label: 'Couple Stage' },
];

export type DecorationSection =
  | 'stage'
  | 'mandap'
  | 'entrance'
  | 'floral'
  | 'lighting'
  | 'ceiling'
  | 'selfie-booth'
  | 'dining'
  | 'walkway'
  | 'lounge';

export const DECORATION_SECTIONS: { id: DecorationSection; label: string; description: string }[] = [
  { id: 'stage', label: 'Stage', description: 'Main ceremony and couple stage concepts' },
  { id: 'mandap', label: 'Mandap', description: 'Sacred canopy and ritual backdrop designs' },
  { id: 'entrance', label: 'Entrance', description: 'Grand arrival and welcome experiences' },
  { id: 'floral', label: 'Floral Decorations', description: 'Arrangements, garlands, and installations' },
  { id: 'lighting', label: 'Lighting', description: 'Ambient, accent, and fairy-light concepts' },
  { id: 'ceiling', label: 'Ceiling Decor', description: 'Drapes, chandeliers, and overhead design' },
  { id: 'selfie-booth', label: 'Selfie Booth', description: 'Photo moments and interactive corners' },
  { id: 'dining', label: 'Dining Area', description: 'Table settings and banquet styling' },
  { id: 'walkway', label: 'Walkway', description: 'Aisles, pathways, and transition zones' },
  { id: 'lounge', label: 'Lounge Area', description: 'Seating clusters and guest relaxation' },
];

export interface DecorationConcept {
  id: string;
  sectionId: DecorationSection;
  name: string;
  imageUrl: string;
  description: string;
  budgetEstimate: number;
  themeIds: string[];
}

export interface StudioChecklistTemplate {
  id: string;
  title: string;
  category: 'theme' | 'palette' | 'design' | 'floral' | 'lighting';
}

export const BUDGET_CATEGORIES = ['decoration', 'lighting', 'floral', 'stage'] as const;
export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export const BUDGET_RATES: Record<BudgetCategory, number> = {
  decoration: 0.35,
  lighting: 0.2,
  floral: 0.25,
  stage: 0.2,
};

const img = (id: string, w = 800) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

export const STUDIO_THEMES: StudioTheme[] = [
  {
    id: 'royal',
    name: 'Royal',
    slug: 'royal',
    description: 'Opulent gold accents, rich fabrics, and regal grandeur for a palace-worthy celebration.',
    coverImage: img('photo-1519225421980-715cb0215aed', 600),
    heroImage: img('photo-1519225421980-715cb0215aed', 1200),
    style: 'luxury',
    venueType: 'indoor',
    season: ['winter', 'summer'],
    colors: ['#B8956B', '#2A2218', '#F5F0E8'],
    budgetMin: 800000,
    budgetMax: 2500000,
    tags: ['luxury', 'gold', 'indoor'],
    gallery: [img('photo-1464366400600-7168b8af9bc3'), img('photo-1519741497674-611481863552')],
    sections: {
      stage: [img('photo-1519225421980-715cb0215aed')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1478146896989-95fb279e3f3c')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Pair with deep maroon florals and crystal chandeliers for maximum impact.',
  },
  {
    id: 'luxury',
    name: 'Luxury',
    slug: 'luxury',
    description: 'Refined contemporary elegance with premium materials and understated glamour.',
    coverImage: img('photo-1464366400600-7168b8af9bc3', 600),
    heroImage: img('photo-1464366400600-7168b8af9bc3', 1200),
    style: 'luxury',
    venueType: 'both',
    season: ['winter', 'summer', 'spring'],
    colors: ['#1A1A1A', '#C9A962', '#FFFFFF'],
    budgetMin: 600000,
    budgetMax: 1800000,
    tags: ['luxury', 'modern', 'both'],
    gallery: [img('photo-1519741497674-611481863552'), img('photo-1519225421980-715cb0215aed')],
    sections: {
      stage: [img('photo-1464366400600-7168b8af9bc3')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Focus on monochromatic palettes with metallic accents.',
  },
  {
    id: 'traditional',
    name: 'Traditional',
    slug: 'traditional',
    description: 'Time-honoured Indian wedding aesthetics with rich maroon, gold, and ceremonial warmth.',
    coverImage: img('photo-1522673607200-1644231a7e75', 600),
    heroImage: img('photo-1522673607200-1644231a7e75', 1200),
    style: 'traditional',
    venueType: 'indoor',
    season: ['winter', 'monsoon'],
    colors: ['#8B2942', '#B8956B', '#FFF8F5'],
    budgetMin: 400000,
    budgetMax: 1200000,
    tags: ['traditional', 'maroon', 'indoor'],
    gallery: [img('photo-1522673607200-1644231a7e75'), img('photo-1519741497674-611481863552')],
    sections: {
      stage: [img('photo-1522673607200-1644231a7e75')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Ideal for multi-day ceremonies with classical mandap structures.',
  },
  {
    id: 'modern',
    name: 'Modern',
    slug: 'modern',
    description: 'Clean lines, architectural florals, and a cosmopolitan celebration aesthetic.',
    coverImage: img('photo-1519741497674-611481863552', 600),
    heroImage: img('photo-1519741497674-611481863552', 1200),
    style: 'modern',
    venueType: 'both',
    season: ['spring', 'summer', 'winter'],
    colors: ['#2C2C2C', '#E8E4DF', '#FFFFFF'],
    budgetMin: 350000,
    budgetMax: 900000,
    tags: ['modern', 'minimal', 'both'],
    gallery: [img('photo-1519741497674-611481863552'), img('photo-1464366400600-7168b8af9bc3')],
    sections: {
      stage: [img('photo-1519741497674-611481863552')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Geometric installations and sculptural floral work beautifully here.',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    slug: 'minimal',
    description: 'Less is more — serene whites, natural textures, and intentional negative space.',
    coverImage: img('photo-1511795409834-ef04bbd61622', 600),
    heroImage: img('photo-1511795409834-ef04bbd61622', 1200),
    style: 'minimal',
    venueType: 'both',
    season: ['spring', 'summer'],
    colors: ['#FAFAF8', '#D4C4B0', '#3D3D3D'],
    budgetMin: 250000,
    budgetMax: 700000,
    tags: ['minimal', 'modern', 'both'],
    gallery: [img('photo-1511795409834-ef04bbd61622'), img('photo-1519741497674-611481863552')],
    sections: {
      stage: [img('photo-1511795409834-ef04bbd61622')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Perfect for intimate gatherings and destination venues.',
  },
  {
    id: 'floral',
    name: 'Floral',
    slug: 'floral',
    description: 'Garden-inspired abundance with lush blooms, arches, and romantic florals everywhere.',
    coverImage: img('photo-1492684223604-3e2d2a6ec6c0', 600),
    heroImage: img('photo-1492684223604-3e2d2a6ec6c0', 1200),
    style: 'floral',
    venueType: 'outdoor',
    season: ['spring', 'winter'],
    colors: ['#E8B4B8', '#2D5016', '#FFF5F5'],
    budgetMin: 450000,
    budgetMax: 1100000,
    tags: ['floral', 'garden', 'outdoor'],
    gallery: [img('photo-1492684223604-3e2d2a6ec6c0'), img('photo-1511795409834-ef04bbd61622')],
    sections: {
      stage: [img('photo-1492684223604-3e2d2a6ec6c0')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Seasonal blooms reduce cost — plan 2–3 months ahead.',
  },
  {
    id: 'garden',
    name: 'Garden',
    slug: 'garden',
    description: 'Outdoor enchantment under open skies with natural greenery and soft daylight.',
    coverImage: img('photo-1478146896989-95fb279e3f3c', 600),
    heroImage: img('photo-1478146896989-95fb279e3f3c', 1200),
    style: 'floral',
    venueType: 'outdoor',
    season: ['spring', 'winter'],
    colors: ['#4A7C59', '#F5E6D3', '#FFFFFF'],
    budgetMin: 300000,
    budgetMax: 850000,
    tags: ['garden', 'outdoor', 'floral'],
    gallery: [img('photo-1478146896989-95fb279e3f3c'), img('photo-1492684223604-3e2d2a6ec6c0')],
    sections: {
      stage: [img('photo-1478146896989-95fb279e3f3c')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Weather backup plan essential for monsoon season.',
  },
  {
    id: 'palace',
    name: 'Palace',
    slug: 'palace',
    description: 'Heritage venue styling inspired by royal Rajasthani and Mughal architecture.',
    coverImage: img('photo-1519225421980-715cb0215aed', 600),
    heroImage: img('photo-1519225421980-715cb0215aed', 1200),
    style: 'luxury',
    venueType: 'indoor',
    season: ['winter'],
    colors: ['#722F37', '#D4AF37', '#FDF6E3'],
    budgetMin: 900000,
    budgetMax: 3000000,
    tags: ['palace', 'royal', 'indoor'],
    region: 'North India',
    gallery: [img('photo-1519225421980-715cb0215aed'), img('photo-1464366400600-7168b8af9bc3')],
    sections: {
      stage: [img('photo-1519225421980-715cb0215aed')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Heritage venues often have decoration restrictions — confirm early.',
  },
  {
    id: 'destination',
    name: 'Destination',
    slug: 'destination',
    description: 'Travel-worthy celebrations blending local culture with your personal love story.',
    coverImage: img('photo-1519741497674-611481863552', 600),
    heroImage: img('photo-1519741497674-611481863552', 1200),
    style: 'destination',
    venueType: 'outdoor',
    season: ['winter', 'summer'],
    colors: ['#0077B6', '#FDF0D5', '#FFFFFF'],
    budgetMin: 500000,
    budgetMax: 2000000,
    tags: ['destination', 'beach', 'outdoor'],
    gallery: [img('photo-1519741497674-611481863552'), img('photo-1478146896989-95fb279e3f3c')],
    sections: {
      stage: [img('photo-1519741497674-611481863552')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Factor in guest travel and local vendor coordination.',
  },
  {
    id: 'beach',
    name: 'Beach',
    slug: 'beach',
    description: 'Sunset hues, barefoot elegance, and ocean breeze for coastal dream weddings.',
    coverImage: img('photo-1519741497674-611481863552', 600),
    heroImage: img('photo-1519741497674-611481863552', 1200),
    style: 'destination',
    venueType: 'outdoor',
    season: ['winter', 'summer'],
    colors: ['#48CAE4', '#FDF0D5', '#023E8A'],
    budgetMin: 400000,
    budgetMax: 1500000,
    tags: ['beach', 'destination', 'outdoor'],
    gallery: [img('photo-1519741497674-611481863552'), img('photo-1478146896989-95fb279e3f3c')],
    sections: {
      stage: [img('photo-1519741497674-611481863552')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Sunset timing is everything — plan ceremony around golden hour.',
  },
  {
    id: 'vintage',
    name: 'Vintage',
    slug: 'vintage',
    description: 'Nostalgic charm with antique props, muted tones, and romantic old-world details.',
    coverImage: img('photo-1464366400600-7168b8af9bc3', 600),
    heroImage: img('photo-1464366400600-7168b8af9bc3', 1200),
    style: 'vintage',
    venueType: 'indoor',
    season: ['winter', 'monsoon'],
    colors: ['#8B7355', '#F5F0E8', '#4A3728'],
    budgetMin: 350000,
    budgetMax: 900000,
    tags: ['vintage', 'indoor'],
    gallery: [img('photo-1464366400600-7168b8af9bc3'), img('photo-1511795409834-ef04bbd61622')],
    sections: {
      stage: [img('photo-1464366400600-7168b8af9bc3')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Source antique furniture and brass elements for authenticity.',
  },
  {
    id: 'south-indian',
    name: 'South Indian',
    slug: 'south-indian',
    description: 'Temple-inspired aesthetics with banana leaves, brass lamps, and Kanjeevaram richness.',
    coverImage: img('photo-1522673607200-1644231a7e75', 600),
    heroImage: img('photo-1522673607200-1644231a7e75', 1200),
    style: 'traditional',
    venueType: 'both',
    season: ['winter', 'monsoon'],
    colors: ['#B8860B', '#800020', '#FFF8DC'],
    budgetMin: 350000,
    budgetMax: 1000000,
    tags: ['traditional', 'south-indian', 'both'],
    region: 'South India',
    gallery: [img('photo-1522673607200-1644231a7e75'), img('photo-1519741497674-611481863552')],
    sections: {
      stage: [img('photo-1522673607200-1644231a7e75')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Brass lamps and jasmine garlands are signature elements.',
  },
  {
    id: 'north-indian',
    name: 'North Indian',
    slug: 'north-indian',
    description: 'Vibrant phoolon ki chaadar, baraat energy, and Punjabi celebration spirit.',
    coverImage: img('photo-1519225421980-715cb0215aed', 600),
    heroImage: img('photo-1519225421980-715cb0215aed', 1200),
    style: 'traditional',
    venueType: 'both',
    season: ['winter'],
    colors: ['#DC143C', '#FFD700', '#FFF8F0'],
    budgetMin: 400000,
    budgetMax: 1200000,
    tags: ['traditional', 'north-indian', 'both'],
    region: 'North India',
    gallery: [img('photo-1519225421980-715cb0215aed'), img('photo-1522673607200-1644231a7e75')],
    sections: {
      stage: [img('photo-1519225421980-715cb0215aed')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Plan separate sangeet and mehendi decor zones.',
  },
  {
    id: 'temple-wedding',
    name: 'Temple Wedding',
    slug: 'temple-wedding',
    description: 'Sacred simplicity honouring tradition with minimal yet meaningful adornment.',
    coverImage: img('photo-1522673607200-1644231a7e75', 600),
    heroImage: img('photo-1522673607200-1644231a7e75', 1200),
    style: 'traditional',
    venueType: 'outdoor',
    season: ['winter', 'monsoon'],
    colors: ['#FF6B35', '#F7C59F', '#FFFFFF'],
    budgetMin: 150000,
    budgetMax: 500000,
    tags: ['temple', 'traditional', 'outdoor'],
    gallery: [img('photo-1522673607200-1644231a7e75'), img('photo-1511795409834-ef04bbd61622')],
    sections: {
      stage: [img('photo-1522673607200-1644231a7e75')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Check temple decoration guidelines before planning.',
  },
  {
    id: 'contemporary',
    name: 'Contemporary',
    slug: 'contemporary',
    description: 'Bold, art-forward celebrations mixing cultural roots with current design trends.',
    coverImage: img('photo-1519741497674-611481863552', 600),
    heroImage: img('photo-1519741497674-611481863552', 1200),
    style: 'modern',
    venueType: 'both',
    season: ['spring', 'summer', 'winter'],
    colors: ['#264653', '#E9C46A', '#F4A261'],
    budgetMin: 400000,
    budgetMax: 1100000,
    tags: ['contemporary', 'modern', 'both'],
    gallery: [img('photo-1519741497674-611481863552'), img('photo-1464366400600-7168b8af9bc3')],
    sections: {
      stage: [img('photo-1519741497674-611481863552')],
      mandap: [img('photo-1522673607200-1644231a7e75')],
      entrance: [img('photo-1478146896989-95fb279e3f3c')],
      dining: [img('photo-1414235077428-338989a2e8c0')],
      lighting: [img('photo-1519225421980-715cb0215aed')],
      floral: [img('photo-1492684223604-3e2d2a6ec6c0')],
      seating: [img('photo-1511795409834-ef04bbd61622')],
    },
    notes: 'Mix unexpected colour pairings for a signature look.',
  },
];

export const STUDIO_PALETTES: StudioPalette[] = [
  { id: 'gold-ivory', name: 'Gold & Ivory', colors: ['#B8956B', '#F5F0E8', '#2A2218'], mood: 'Regal warmth', style: 'luxury' },
  { id: 'red-gold', name: 'Red & Gold', colors: ['#8B2942', '#D4AF37', '#FFF8F5'], mood: 'Traditional opulence', style: 'traditional' },
  { id: 'emerald-white', name: 'Emerald & White', colors: ['#2D6A4F', '#FFFFFF', '#D8F3DC'], mood: 'Fresh elegance', style: 'modern' },
  { id: 'blush-pink', name: 'Blush Pink', colors: ['#E8B4B8', '#FFF5F5', '#C48484'], mood: 'Romantic soft', style: 'floral' },
  { id: 'lavender', name: 'Lavender', colors: ['#9B8EC4', '#F3EFFF', '#6B5B95'], mood: 'Dreamy pastel', style: 'floral' },
  { id: 'royal-blue', name: 'Royal Blue', colors: ['#1D3557', '#457B9D', '#F1FAEE'], mood: 'Evening grandeur', style: 'luxury' },
  { id: 'peach-cream', name: 'Peach & Cream', colors: ['#F4A261', '#FFF8F0', '#E76F51'], mood: 'Sunset warmth', style: 'destination' },
  { id: 'green-white', name: 'Green & White', colors: ['#40916C', '#FFFFFF', '#D8F3DC'], mood: 'Garden fresh', style: 'floral' },
];

function buildInspirations(): StudioInspiration[] {
  const collections: InspirationCollection[] = ['stage', 'mandap', 'entrance', 'lighting', 'floral', 'dining', 'reception', 'couple-stage'];
  const items: StudioInspiration[] = [];
  let i = 0;
  for (const col of collections) {
    for (let j = 0; j < 6; j++) {
      const theme = STUDIO_THEMES[i % STUDIO_THEMES.length]!;
      items.push({
        id: `insp-${col}-${j}`,
        title: `${col.replace(/-/g, ' ')} concept ${j + 1}`,
        imageUrl: theme.gallery[j % theme.gallery.length] || theme.coverImage,
        collection: col,
        themeIds: [theme.id],
        style: theme.style,
        venueType: theme.venueType,
        colors: theme.colors,
        budgetImpact: 25000 + j * 15000,
        tags: [col, theme.style, theme.venueType],
      });
      i++;
    }
  }
  return items;
}

export const STUDIO_INSPIRATIONS = buildInspirations();

function buildDecorationConcepts(): DecorationConcept[] {
  const concepts: DecorationConcept[] = [];
  for (const section of DECORATION_SECTIONS) {
    for (let i = 0; i < 4; i++) {
      const theme = STUDIO_THEMES[i % STUDIO_THEMES.length]!;
      concepts.push({
        id: `deco-${section.id}-${i}`,
        sectionId: section.id,
        name: `${section.label} Concept ${i + 1}`,
        imageUrl: theme.sections[section.id === 'floral' ? 'floral' : section.id === 'mandap' ? 'mandap' : 'stage']?.[0] || theme.coverImage,
        description: `${section.description} — inspired by ${theme.name}.`,
        budgetEstimate: 80000 + i * 40000,
        themeIds: [theme.id],
      });
    }
  }
  return concepts;
}

export const DECORATION_CONCEPTS = buildDecorationConcepts();

export const CHECKLIST_TEMPLATES: StudioChecklistTemplate[] = [
  { id: 'finalize-theme', title: 'Finalize Theme', category: 'theme' },
  { id: 'select-palette', title: 'Select Color Palette', category: 'palette' },
  { id: 'save-stage', title: 'Save Stage Design', category: 'design' },
  { id: 'select-entrance', title: 'Select Entrance Concept', category: 'design' },
  { id: 'choose-floral', title: 'Choose Floral Style', category: 'floral' },
  { id: 'lighting-plan', title: 'Plan Lighting Mood', category: 'lighting' },
  { id: 'mandap-design', title: 'Confirm Mandap Design', category: 'design' },
  { id: 'mood-board', title: 'Create Mood Board', category: 'theme' },
  { id: 'dining-setup', title: 'Finalize Dining Setup', category: 'design' },
  { id: 'share-collaborators', title: 'Share Plans with Collaborators', category: 'theme' },
];

export function getThemeById(id: string) {
  return STUDIO_THEMES.find((t) => t.id === id);
}

export function filterThemes(params: {
  search?: string;
  style?: string;
  venueType?: string;
  season?: string;
  color?: string;
  budgetMax?: number;
}) {
  return STUDIO_THEMES.filter((t) => {
    if (params.search) {
      const q = params.search.toLowerCase();
      if (!t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q) && !t.tags.some((tag) => tag.includes(q))) {
        return false;
      }
    }
    if (params.style && t.style !== params.style && !t.tags.includes(params.style)) return false;
    if (params.venueType && t.venueType !== params.venueType && t.venueType !== 'both') return false;
    if (params.season && !t.season.includes(params.season as StudioSeason)) return false;
    if (params.budgetMax && t.budgetMin > params.budgetMax) return false;
    if (params.color && !t.colors.some((c) => c.toLowerCase().includes(params.color!.toLowerCase()))) return false;
    return true;
  });
}

export function filterInspirations(params: {
  search?: string;
  collection?: string;
  style?: string;
  themeId?: string;
}) {
  return STUDIO_INSPIRATIONS.filter((item) => {
    if (params.collection && item.collection !== params.collection) return false;
    if (params.style && item.style !== params.style) return false;
    if (params.themeId && !item.themeIds.includes(params.themeId)) return false;
    if (params.search) {
      const q = params.search.toLowerCase();
      if (!item.title.toLowerCase().includes(q) && !item.tags.some((t) => t.includes(q))) return false;
    }
    return true;
  });
}

export function computeBudgetEstimate(savedItems: { budgetImpact?: number; budgetEstimate?: number }[]) {
  const total = savedItems.reduce((s, i) => s + (i.budgetImpact ?? i.budgetEstimate ?? 0), 0);
  return {
    decoration: Math.round(total * BUDGET_RATES.decoration),
    lighting: Math.round(total * BUDGET_RATES.lighting),
    floral: Math.round(total * BUDGET_RATES.floral),
    stage: Math.round(total * BUDGET_RATES.stage),
    total,
  };
}
