import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../../config';
import { AppError } from '../../lib/errors';
import type { CloudinaryUploadResult, MediaResourceType } from './types';

export function isCloudinaryConfigured() {
  return Boolean(
    config.cloudinary.cloudName &&
      config.cloudinary.apiKey &&
      config.cloudinary.apiSecret,
  );
}

function ensureCloudinaryConfig() {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

function extensionForMime(mime: string) {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/avif':
      return 'avif';
    default:
      return 'bin';
  }
}

/**
 * Low-level Cloudinary (or local-dev) adapter.
 * Domain code must never call this — use MediaService.
 */
export class CloudinaryService {
  async uploadImage(
    file: Express.Multer.File,
    folder: string,
  ): Promise<CloudinaryUploadResult> {
    if (isCloudinaryConfigured()) {
      return this.uploadToCloudinary(file, folder, 'image');
    }
    if (config.env === 'production') {
      throw AppError.badRequest('File storage is not configured');
    }
    return this.uploadLocally(file, folder, 'image');
  }

  async destroy(publicId: string, resourceType: MediaResourceType = 'image'): Promise<void> {
    if (!publicId) return;

    if (isCloudinaryConfigured()) {
      ensureCloudinaryConfig();
      await new Promise<void>((resolve, reject) => {
        cloudinary.uploader.destroy(
          publicId,
          { resource_type: resourceType === 'image' ? 'image' : 'raw', invalidate: true },
          (err, result) => {
            if (err) {
              reject(err);
              return;
            }
            // "not found" is fine — asset already gone
            if (result?.result === 'ok' || result?.result === 'not found') {
              resolve();
              return;
            }
            resolve();
          },
        );
      });
      return;
    }

    // Local fallback: publicId looks like "evanto/.../uuid.ext"
    const absPath = path.join(config.upload.localDir, publicId);
    try {
      await fs.unlink(absPath);
    } catch {
      // ignore missing files
    }
  }

  private async uploadToCloudinary(
    file: Express.Multer.File,
    folder: string,
    resourceType: MediaResourceType,
  ): Promise<CloudinaryUploadResult> {
    ensureCloudinaryConfig();

    return new Promise<CloudinaryUploadResult>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: resourceType === 'image' ? 'image' : 'raw',
          use_filename: true,
          unique_filename: true,
          overwrite: false,
          // Automatic optimization on delivery / derived assets
          transformation: [{ quality: 'auto', fetch_format: 'auto' }],
        },
        (err, uploaded) => {
          if (err || !uploaded) {
            reject(err || new Error('Cloudinary upload failed'));
            return;
          }
          resolve({
            secureUrl: uploaded.secure_url,
            publicId: uploaded.public_id,
            assetId: uploaded.asset_id ?? null,
            width: uploaded.width ?? null,
            height: uploaded.height ?? null,
            format: uploaded.format ?? null,
            bytes: uploaded.bytes ?? file.size,
            resourceType,
            folder,
            storage: 'cloudinary',
          });
        },
      );
      stream.end(file.buffer);
    });
  }

  private async uploadLocally(
    file: Express.Multer.File,
    folder: string,
    resourceType: MediaResourceType,
  ): Promise<CloudinaryUploadResult> {
    const ext = extensionForMime(file.mimetype);
    const fileId = randomUUID();
    const relativeDir = folder.replace(/^\/+|\/+$/g, '');
    const fileName = `${fileId}.${ext}`;
    const absDir = path.join(config.upload.localDir, relativeDir);
    await fs.mkdir(absDir, { recursive: true });
    const absPath = path.join(absDir, fileName);
    await fs.writeFile(absPath, file.buffer);

    const publicId = `${relativeDir}/${fileName}`.replace(/\\/g, '/');
    const urlPath = `${config.upload.publicPath}/${publicId}`.replace(/\\/g, '/');

    return {
      secureUrl: `${config.apiUrl}${urlPath}`,
      publicId,
      assetId: null,
      width: null,
      height: null,
      format: ext,
      bytes: file.size,
      resourceType,
      folder: relativeDir,
      storage: 'local',
    };
  }

  async getHealth() {
    const mode = isCloudinaryConfigured() ? ('cloudinary' as const) : ('local' as const);

    if (mode === 'cloudinary') {
      return {
        status: 'healthy' as const,
        mode,
        message: 'Cloudinary configured',
        availableSpace: null as string | null,
      };
    }

    if (config.env === 'production') {
      return {
        status: 'error' as const,
        mode,
        message: 'Cloudinary required in production but not configured',
        availableSpace: null as string | null,
      };
    }

    try {
      await fs.mkdir(config.upload.localDir, { recursive: true });
      await fs.access(config.upload.localDir);
      return {
        status: 'healthy' as const,
        mode,
        message: `Local uploads ready (${config.upload.localDir})`,
        availableSpace: null as string | null,
      };
    } catch (err) {
      return {
        status: 'error' as const,
        mode,
        message: err instanceof Error ? err.message : 'Local upload dir unavailable',
        availableSpace: null as string | null,
      };
    }
  }
}

export const cloudinaryService = new CloudinaryService();
