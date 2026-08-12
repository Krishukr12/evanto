import multer from 'multer';
import { config } from '../config';
import { AppError } from '../lib/errors';

const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
];

export const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.upload.maxImageBytes, files: 1 },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIMES.includes(file.mimetype.toLowerCase())) {
      cb(
        AppError.badRequest(
          'Unsupported file type. Allowed: JPEG, PNG, WebP, AVIF',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

export { ALLOWED_IMAGE_MIMES };
