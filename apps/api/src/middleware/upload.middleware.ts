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

export function maxImageUploadMb() {
  return Math.round(config.upload.maxImageBytes / (1024 * 1024));
}

export function imageTooLargeMessage(fileName?: string) {
  const mb = maxImageUploadMb();
  if (fileName) {
    return `"${fileName}" is larger than ${mb} MB. Please choose an image of ${mb} MB or less.`;
  }
  return `This image is larger than ${mb} MB. Please choose a file of ${mb} MB or less.`;
}

export function imageTooLargeError(fileName?: string) {
  return AppError.fileTooLarge(imageTooLargeMessage(fileName));
}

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
