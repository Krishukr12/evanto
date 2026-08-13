# Phase 1 — File Upload (superseded)

> **Canonical docs:** see [`MEDIA_MANAGEMENT.md`](./MEDIA_MANAGEMENT.md) for the production media system (`MediaService`, folder map, replace/delete).

Authenticated media upload API. Cloudinary when configured; local disk fallback in development.

## Endpoints

| Method | Path | Auth |
|--------|------|------|
| `GET` | `/api/v1/uploads/status` | Bearer + `file:upload` |
| `POST` | `/api/v1/uploads` | Bearer + `file:upload` — multipart `file` + `entityType` + `entityId` + `category` |
| `POST` | `/api/v1/uploads/replace` | Replace singular assets (logo/cover/avatar/profile) |
| `DELETE` | `/api/v1/uploads` | JSON `{ publicId }` |

### Response shape

See `MEDIA_MANAGEMENT.md`. Fields include `secureUrl`, `publicId`, `assetId`, `width`, `height`, `format`, `bytes`, `resourceType`.

## Limits

| Type | MIME | Max size |
|------|------|----------|
| Images | JPEG, PNG, WebP, AVIF | 50MB (env `UPLOAD_MAX_IMAGE_BYTES`) |

## Storage mode

1. **Cloudinary** — if `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are set  
2. **Local** — otherwise in non-production; files under `apps/api/uploads/`, served at `/uploads/*`  
3. **Production without Cloudinary** — upload rejected (`File storage is not configured`)

## Client helper

```ts
import { createApiClient } from '@venue-manager/api-client';

const api = createApiClient();
const asset = await api.uploadFile(file, {
  entityType: 'business',
  entityId: businessId,
  category: 'gallery',
});
```
