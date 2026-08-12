import type { MediaEntityType } from './folder-map';

export type MediaResourceType = 'image' | 'raw';
export type MediaStorage = 'cloudinary' | 'local';

export interface MediaUploadInput {
  file: Express.Multer.File;
  entityType: MediaEntityType;
  entityId: string;
  category: string;
  uploadedById?: string;
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  assetId: string | null;
  width: number | null;
  height: number | null;
  format: string | null;
  bytes: number;
  resourceType: MediaResourceType;
  folder: string;
  storage: MediaStorage;
}

export interface MediaAssetDto {
  id: string;
  entityType: string;
  entityId: string;
  category: string;
  folder: string;
  secureUrl: string;
  publicId: string;
  assetId: string | null;
  width: number | null;
  height: number | null;
  format: string | null;
  bytes: number;
  resourceType: string;
  mimeType: string | null;
  originalName: string | null;
  storage: string;
  uploadedById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Wire-compatible shape for clients that still read `url` / `publicId`. */
export interface MediaUploadResult {
  id: string;
  url: string;
  secureUrl: string;
  publicId: string;
  assetId: string | null;
  width: number | null;
  height: number | null;
  format: string | null;
  bytes: number;
  resourceType: MediaResourceType;
  mimeType: string;
  originalName: string;
  storage: MediaStorage;
  folder: string;
  entityType: string;
  entityId: string;
  category: string;
}

export interface MediaReplaceInput extends MediaUploadInput {
  /** When set, deletes this asset after a successful upload. */
  previousPublicId?: string;
}
