/**
 * @deprecated Use `mediaService` from `./media` instead.
 * Kept as a thin compatibility shim for any remaining imports.
 */
export {
  mediaService as uploadService,
  isCloudinaryConfigured,
  type MediaUploadResult as UploadedFileResult,
} from './media';

import { mediaService } from './media';
import type { MediaUploadResult } from './media';

/** Legacy helper — routes uploads to `temp/uploads` under the caller's id. */
export class UploadService {
  async upload(file: Express.Multer.File | undefined, userId: string): Promise<MediaUploadResult> {
    return mediaService.upload({
      file: file!,
      entityType: 'temp',
      entityId: userId,
      category: 'uploads',
      uploadedById: userId,
    });
  }

  async getHealth() {
    return mediaService.getHealth();
  }
}
