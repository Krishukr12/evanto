import { prisma, type MediaAsset } from '@venue-manager/database';
import { AppError } from '../../lib/errors';
import { config } from '../../config';
import {
  buildMediaFolder,
  isMediaEntityType,
  listAllowedMimeSummary,
  SINGULAR_CATEGORIES,
  type MediaEntityType,
} from './folder-map';
import { cloudinaryService, isCloudinaryConfigured } from './cloudinary.service';
import type {
  MediaAssetDto,
  MediaReplaceInput,
  MediaUploadInput,
  MediaUploadResult,
} from './types';

const IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif']);

let lastUploadSuccessAt: string | null = null;
let lastUploadFailureAt: string | null = null;
let lastUploadFailureReason: string | null = null;

function toDto(row: MediaAsset): MediaAssetDto {
  return {
    id: row.id,
    entityType: row.entityType,
    entityId: row.entityId,
    category: row.category,
    folder: row.folder,
    secureUrl: row.secureUrl,
    publicId: row.publicId,
    assetId: row.assetId,
    width: row.width,
    height: row.height,
    format: row.format,
    bytes: row.bytes,
    resourceType: row.resourceType,
    mimeType: row.mimeType,
    originalName: row.originalName,
    storage: row.storage,
    uploadedById: row.uploadedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toUploadResult(row: MediaAsset): MediaUploadResult {
  return {
    id: row.id,
    url: row.secureUrl,
    secureUrl: row.secureUrl,
    publicId: row.publicId,
    assetId: row.assetId,
    width: row.width,
    height: row.height,
    format: row.format,
    bytes: row.bytes,
    resourceType: row.resourceType === 'raw' ? 'raw' : 'image',
    mimeType: row.mimeType || 'application/octet-stream',
    originalName: row.originalName || '',
    storage: row.storage === 'local' ? 'local' : 'cloudinary',
    folder: row.folder,
    entityType: row.entityType,
    entityId: row.entityId,
    category: row.category,
  };
}

function extensionOf(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return '';
  return fileName.slice(idx + 1).toLowerCase();
}

/**
 * Central media gateway for Evanto.
 * Business / Vendor / User / Wedding modules must call this — never Cloudinary directly.
 */
export class MediaService {
  assertImageFile(file: Express.Multer.File | undefined) {
    if (!file) throw AppError.badRequest('File is required');

    const mime = (file.mimetype || '').toLowerCase();
    const ext = extensionOf(file.originalname || '');

    const mimeOk = IMAGE_MIMES.has(mime);
    const extOk = !ext || ALLOWED_EXTENSIONS.has(ext);

    if (!mimeOk || !extOk) {
      throw AppError.badRequest(
        `Unsupported file type. Allowed: ${listAllowedMimeSummary()}`,
      );
    }

    if (file.size > config.upload.maxImageBytes) {
      throw AppError.badRequest(
        `Image exceeds ${Math.round(config.upload.maxImageBytes / (1024 * 1024))}MB limit`,
      );
    }

    return file;
  }

  parseEntity(entityType: string, category: string, entityId: string): {
    entityType: MediaEntityType;
    category: string;
    entityId: string;
    folder: string;
  } {
    if (!isMediaEntityType(entityType)) {
      throw AppError.badRequest(
        `Invalid entityType "${entityType}". Allowed: business, vendor, user, wedding, temp`,
      );
    }

    const id = entityId?.trim();
    if (!id) throw AppError.badRequest('entityId is required');

    try {
      const folder = buildMediaFolder(entityType, id, category);
      return { entityType, category, entityId: id, folder };
    } catch (err) {
      throw AppError.badRequest(err instanceof Error ? err.message : 'Invalid media path');
    }
  }

  /**
   * Upload an image into the mapped folder and persist MediaAsset metadata.
   * Singular categories (logo, cover, avatar, profile) automatically replace the previous asset.
   */
  async upload(input: MediaUploadInput): Promise<MediaUploadResult> {
    const file = this.assertImageFile(input.file);
    const parsed = this.parseEntity(input.entityType, input.category, input.entityId);

    if (SINGULAR_CATEGORIES.has(parsed.category)) {
      return this.replace({
        ...input,
        entityType: parsed.entityType,
        entityId: parsed.entityId,
        category: parsed.category,
        file,
      });
    }

    return this.uploadNew(file, parsed, input.uploadedById);
  }

  /**
   * Upload a new asset, delete the previous Cloudinary object (if any), update DB.
   * Intended for logo / cover / avatar / profile.
   */
  async replace(input: MediaReplaceInput): Promise<MediaUploadResult> {
    const file = this.assertImageFile(input.file);
    const parsed = this.parseEntity(input.entityType, input.category, input.entityId);

    const existing =
      (input.previousPublicId
        ? await prisma.mediaAsset.findFirst({
            where: { publicId: input.previousPublicId, deletedAt: null },
          })
        : null) ??
      (await prisma.mediaAsset.findFirst({
        where: {
          entityType: parsed.entityType,
          entityId: parsed.entityId,
          category: parsed.category,
          deletedAt: null,
        },
        orderBy: { createdAt: 'desc' },
      }));

    const created = await this.uploadNew(file, parsed, input.uploadedById);

    if (existing) {
      await this.deleteById(existing.id, { skipNotFound: true });
    }

    return created;
  }

  async deleteById(mediaAssetId: string, opts?: { skipNotFound?: boolean }): Promise<void> {
    const asset = await prisma.mediaAsset.findFirst({
      where: { id: mediaAssetId, deletedAt: null },
    });
    if (!asset) {
      if (opts?.skipNotFound) return;
      throw AppError.notFound('Media asset not found');
    }
    await this.destroyAsset(asset);
  }

  async deleteByPublicId(publicId: string, opts?: { skipNotFound?: boolean }): Promise<void> {
    if (!publicId) return;
    const asset = await prisma.mediaAsset.findFirst({
      where: { publicId, deletedAt: null },
    });
    if (!asset) {
      // Orphan / legacy publicId — still attempt Cloudinary cleanup
      try {
        await cloudinaryService.destroy(publicId, 'image');
      } catch {
        // ignore
      }
      if (opts?.skipNotFound) return;
      // Idempotent: treat missing DB row as already deleted after Cloudinary attempt
      return;
    }
    await this.destroyAsset(asset);
  }

  async getById(mediaAssetId: string): Promise<MediaAssetDto | null> {
    const row = await prisma.mediaAsset.findFirst({
      where: { id: mediaAssetId, deletedAt: null },
    });
    return row ? toDto(row) : null;
  }

  async listByEntity(
    entityType: MediaEntityType,
    entityId: string,
    category?: string,
  ): Promise<MediaAssetDto[]> {
    const rows = await prisma.mediaAsset.findMany({
      where: {
        entityType,
        entityId,
        deletedAt: null,
        ...(category ? { category } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toDto);
  }

  async getHealth() {
    const base = await cloudinaryService.getHealth();
    return {
      ...base,
      lastUploadSuccessAt,
      lastUploadFailureAt,
      lastUploadFailureReason,
      maxImageBytes: config.upload.maxImageBytes,
      allowedMimeTypes: [...IMAGE_MIMES],
      rootFolder: 'evanto',
      configured: isCloudinaryConfigured(),
    };
  }

  private async uploadNew(
    file: Express.Multer.File,
    parsed: { entityType: MediaEntityType; entityId: string; category: string; folder: string },
    uploadedById?: string,
  ): Promise<MediaUploadResult> {
    try {
      const uploaded = await cloudinaryService.uploadImage(file, parsed.folder);

      const row = await prisma.mediaAsset.create({
        data: {
          entityType: parsed.entityType,
          entityId: parsed.entityId,
          category: parsed.category,
          folder: uploaded.folder,
          secureUrl: uploaded.secureUrl,
          publicId: uploaded.publicId,
          assetId: uploaded.assetId,
          width: uploaded.width,
          height: uploaded.height,
          format: uploaded.format,
          bytes: uploaded.bytes,
          resourceType: uploaded.resourceType,
          mimeType: file.mimetype,
          originalName: file.originalname,
          storage: uploaded.storage,
          uploadedById: uploadedById ?? null,
        },
      });

      lastUploadSuccessAt = new Date().toISOString();
      return toUploadResult(row);
    } catch (err) {
      lastUploadFailureAt = new Date().toISOString();
      lastUploadFailureReason = err instanceof Error ? err.message : 'Upload failed';
      throw err;
    }
  }

  private async destroyAsset(asset: MediaAsset): Promise<void> {
    try {
      await cloudinaryService.destroy(
        asset.publicId,
        asset.resourceType === 'raw' ? 'raw' : 'image',
      );
    } catch (err) {
      // Log-and-continue: DB soft-delete still proceeds so app state stays consistent
      lastUploadFailureAt = new Date().toISOString();
      lastUploadFailureReason =
        err instanceof Error ? `Delete failed: ${err.message}` : 'Delete failed';
    }

    await prisma.mediaAsset.update({
      where: { id: asset.id },
      data: { deletedAt: new Date() },
    });
  }
}

export const mediaService = new MediaService();
