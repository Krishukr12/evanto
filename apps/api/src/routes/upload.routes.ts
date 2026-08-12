import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { mediaUpload, ALLOWED_IMAGE_MIMES } from '../middleware/upload.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { PERMISSIONS, UserRole } from '@venue-manager/types';
import {
  mediaService,
  isCloudinaryConfigured,
  MEDIA_ENTITY_FOLDERS,
  isMediaEntityType,
} from '../services/media';
import { meteringService } from '../services/saas/metering.service';
import { AppError } from '../lib/errors';
import { config } from '../config';

const router = Router();

function parseMultipartFields(body: Record<string, unknown>) {
  const entityType = typeof body.entityType === 'string' ? body.entityType.trim() : '';
  const entityId = typeof body.entityId === 'string' ? body.entityId.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  return { entityType, entityId, category };
}

const multerSingle: RequestHandler = (req, res, next) => {
  mediaUpload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          AppError.badRequest(
            `Image exceeds ${Math.round(config.upload.maxImageBytes / (1024 * 1024))}MB limit`,
          ),
        );
      }
      return next(AppError.badRequest(err.message));
    }
    return next(err);
  });
};

async function maybeMeter(ownerId: string, role: string, bytes: number, phase: 'assert' | 'record') {
  const meterStorage = role === UserRole.VENUE_OWNER || role === UserRole.VENDOR;
  if (!meterStorage) return;
  if (phase === 'assert') {
    await meteringService.assertStorageUpload({ ownerId, bytes });
  } else {
    await meteringService.recordStorageUpload({ ownerId, bytes });
  }
}

router.use(authenticate, authorize(PERMISSIONS.FILE_UPLOAD));

router.get(
  '/status',
  asyncHandler(async (_req, res) => {
    const health = await mediaService.getHealth();
    res.json({
      success: true,
      data: {
        storage: isCloudinaryConfigured() ? 'cloudinary' : 'local',
        maxImageBytes: config.upload.maxImageBytes,
        allowedMimeTypes: ALLOWED_IMAGE_MIMES,
        rootFolder: 'evanto',
        entities: Object.fromEntries(
          Object.entries(MEDIA_ENTITY_FOLDERS).map(([type, def]) => [
            type,
            { folder: def.folder, categories: [...def.categories] },
          ]),
        ),
        health,
      },
    });
  }),
);

/**
 * POST /uploads
 * Multipart: file + entityType + entityId + category
 */
router.post(
  '/',
  multerSingle,
  asyncHandler(async (req, res) => {
    const { entityType, entityId, category } = parseMultipartFields(req.body || {});

    if (!entityType || !entityId || !category) {
      throw AppError.badRequest(
        'entityType, entityId, and category are required (with multipart file)',
      );
    }
    if (!isMediaEntityType(entityType)) {
      throw AppError.badRequest(
        'Invalid entityType. Allowed: business, vendor, user, wedding, temp',
      );
    }

    const role = String(req.user!.role);
    if (req.file) {
      await maybeMeter(req.user!.id, role, req.file.size, 'assert');
    }

    const uploaded = await mediaService.upload({
      file: req.file!,
      entityType,
      entityId,
      category,
      uploadedById: req.user!.id,
    });

    await maybeMeter(req.user!.id, role, uploaded.bytes || req.file?.size || 0, 'record');

    res.status(201).json({ success: true, data: uploaded });
  }),
);

/**
 * POST /uploads/replace
 * Replace logo/cover/avatar/profile — upload new, delete old Cloudinary asset, update DB.
 */
router.post(
  '/replace',
  multerSingle,
  asyncHandler(async (req, res) => {
    const { entityType, entityId, category } = parseMultipartFields(req.body || {});
    const previousPublicId =
      typeof req.body?.previousPublicId === 'string'
        ? req.body.previousPublicId.trim()
        : undefined;

    if (!entityType || !entityId || !category) {
      throw AppError.badRequest(
        'entityType, entityId, and category are required (with multipart file)',
      );
    }
    if (!isMediaEntityType(entityType)) {
      throw AppError.badRequest(
        'Invalid entityType. Allowed: business, vendor, user, wedding, temp',
      );
    }

    const role = String(req.user!.role);
    if (req.file) {
      await maybeMeter(req.user!.id, role, req.file.size, 'assert');
    }

    const uploaded = await mediaService.replace({
      file: req.file!,
      entityType,
      entityId,
      category,
      uploadedById: req.user!.id,
      previousPublicId,
    });

    await maybeMeter(req.user!.id, role, uploaded.bytes || req.file?.size || 0, 'record');

    res.status(201).json({ success: true, data: uploaded });
  }),
);

/**
 * DELETE /uploads
 * Body: { publicId } — deletes Cloudinary asset + soft-deletes MediaAsset.
 */
router.delete(
  '/',
  validateBody(z.object({ publicId: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const publicId = req.body.publicId as string;
    await mediaService.deleteByPublicId(publicId);
    res.json({ success: true, data: { deleted: true, publicId } });
  }),
);

/**
 * DELETE /uploads/asset/:id
 * Delete by MediaAsset id.
 */
router.delete(
  '/asset/:id',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await mediaService.deleteById(id);
    res.json({ success: true, data: { deleted: true, id } });
  }),
);

export default router;
