export {
  MEDIA_ROOT,
  MEDIA_ENTITY_FOLDERS,
  SINGULAR_CATEGORIES,
  buildMediaFolder,
  isMediaEntityType,
  assertCategoryForEntity,
  type MediaEntityType,
  type MediaCategory,
  type MediaCategoryFor,
} from './folder-map';
export { cloudinaryService, isCloudinaryConfigured, CloudinaryService } from './cloudinary.service';
export { mediaService, MediaService } from './media.service';
export type {
  MediaUploadInput,
  MediaReplaceInput,
  MediaUploadResult,
  MediaAssetDto,
  MediaResourceType,
  MediaStorage,
  CloudinaryUploadResult,
} from './types';
