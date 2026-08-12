/**
 * Evanto media folder registry.
 *
 * To support a new entity (events, blogs, offers, payments, …):
 * 1. Add it to `MEDIA_ENTITY_FOLDERS` with its allowed categories
 * 2. Optionally mark singular categories in `SINGULAR_CATEGORIES`
 *
 * Upload / delete / replace logic never needs to change.
 */

export const MEDIA_ROOT = 'evanto';

/** API entity type → Cloudinary folder segment under `evanto/`. */
export const MEDIA_ENTITY_FOLDERS = {
  business: {
    folder: 'businesses',
    categories: ['logo', 'cover', 'gallery', 'menus', 'documents', 'amenities'] as const,
  },
  vendor: {
    folder: 'vendors',
    categories: ['profile', 'gallery', 'documents'] as const,
  },
  user: {
    folder: 'users',
    categories: ['avatar'] as const,
  },
  wedding: {
    folder: 'weddings',
    categories: ['inspiration', 'uploads'] as const,
  },
  temp: {
    folder: 'temp',
    /** Pre-create uploads (draft forms) land here until attached to an entity. */
    categories: ['uploads'] as const,
  },
} as const;

export type MediaEntityType = keyof typeof MEDIA_ENTITY_FOLDERS;

export type MediaCategoryFor<E extends MediaEntityType> =
  (typeof MEDIA_ENTITY_FOLDERS)[E]['categories'][number];

export type MediaCategory = MediaCategoryFor<MediaEntityType>;

/** Categories that hold at most one asset — replace deletes the previous file. */
export const SINGULAR_CATEGORIES = new Set<string>([
  'logo',
  'cover',
  'avatar',
  'profile',
]);

export function isMediaEntityType(value: string): value is MediaEntityType {
  return Object.prototype.hasOwnProperty.call(MEDIA_ENTITY_FOLDERS, value);
}

export function assertCategoryForEntity(
  entityType: MediaEntityType,
  category: string,
): asserts category is MediaCategory {
  const allowed = MEDIA_ENTITY_FOLDERS[entityType].categories as readonly string[];
  if (!allowed.includes(category)) {
    throw new Error(
      `Invalid category "${category}" for entity "${entityType}". Allowed: ${allowed.join(', ')}`,
    );
  }
}

/**
 * Build Cloudinary folder path.
 *
 * Examples:
 *   business + logo     → evanto/businesses/{id}/logo
 *   vendor + profile    → evanto/vendors/{id}/profile
 *   user + avatar       → evanto/users/{id}/avatar
 *   temp + uploads      → evanto/temp
 */
export function buildMediaFolder(
  entityType: MediaEntityType,
  entityId: string,
  category: string,
): string {
  assertCategoryForEntity(entityType, category);
  const segment = MEDIA_ENTITY_FOLDERS[entityType].folder;

  if (entityType === 'temp') {
    return `${MEDIA_ROOT}/${segment}`;
  }

  if (!entityId?.trim()) {
    throw new Error('entityId is required');
  }

  return `${MEDIA_ROOT}/${segment}/${entityId.trim()}/${category}`;
}

export function listAllowedMimeSummary(): string {
  return 'JPEG, PNG, WebP, AVIF';
}
