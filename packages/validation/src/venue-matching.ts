/** Shared catalogs for venue matching profile (onboarding + recommendation engine). */

export const VENUE_AMENITY_TAGS = [
  'Parking',
  'Valet',
  'AC',
  'WiFi',
  'Stage',
  'Sound System',
  'Projector',
  'LED Screen',
  'DJ Ready',
  'Catering',
  'Outside Catering Allowed',
  'Bar',
  'Garden / Lawn',
  'Rooftop',
  'Bridal Room',
  'Guest Rooms',
  'Pool',
  'Power Backup',
  'Wheelchair Access',
  'Decoration Included',
] as const;

export const VENUE_FOOD_OPTIONS = [
  'veg',
  'non_veg',
  'jain',
  'outside_catering',
] as const;

export const VENUE_AV_FEATURES = [
  'sound',
  'projector',
  'led',
  'stage',
  'dj',
] as const;

export const VENUE_STYLE_TAGS = [
  'modern',
  'heritage',
  'luxury',
  'lawn',
  'rooftop',
  'rustic',
  'banquet',
  'resort',
] as const;

export type VenueAmenityTag = (typeof VENUE_AMENITY_TAGS)[number];
export type VenueFoodOption = (typeof VENUE_FOOD_OPTIONS)[number];
export type VenueAvFeature = (typeof VENUE_AV_FEATURES)[number];
export type VenueStyleTag = (typeof VENUE_STYLE_TAGS)[number];
