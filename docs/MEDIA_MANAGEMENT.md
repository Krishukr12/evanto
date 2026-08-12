# Media Management (Cloudinary)

Centralized Evanto media pipeline. All uploads go through `MediaService` — domain modules never call Cloudinary directly.

## Folder structure

```
evanto/
├── businesses/{businessId}/logo|cover|gallery|menus|documents|amenities
├── vendors/{vendorId}/profile|gallery|documents
├── users/{userId}/avatar
├── weddings/{weddingId}/inspiration|uploads
└── temp/          # draft uploads before an entity exists
```

Adding a new entity (events, blogs, offers, …) only requires extending `MEDIA_ENTITY_FOLDERS` in `apps/api/src/services/media/folder-map.ts`.

## Endpoints

| Method | Path | Body |
|--------|------|------|
| `GET` | `/api/v1/uploads/status` | — |
| `POST` | `/api/v1/uploads` | multipart: `file`, `entityType`, `entityId`, `category` |
| `POST` | `/api/v1/uploads/replace` | multipart: same + optional `previousPublicId` |
| `DELETE` | `/api/v1/uploads` | JSON `{ publicId }` |
| `DELETE` | `/api/v1/uploads/asset/:id` | — |

### Upload response

```json
{
  "success": true,
  "data": {
    "id": "clx…",
    "url": "https://res.cloudinary.com/…/image/upload/…",
    "secureUrl": "https://res.cloudinary.com/…/image/upload/…",
    "publicId": "evanto/businesses/…/gallery/…",
    "assetId": "…",
    "width": 1920,
    "height": 1080,
    "format": "jpg",
    "bytes": 245678,
    "resourceType": "image",
    "folder": "evanto/businesses/{id}/gallery",
    "entityType": "business",
    "entityId": "…",
    "category": "gallery",
    "storage": "cloudinary"
  }
}
```

Persisted on `media_assets` (and denormalized onto `business_images` when attached to a gallery).

## Validation

| Rule | Value |
|------|--------|
| MIME | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |
| Max size | 10 MB (`UPLOAD_MAX_IMAGE_BYTES`) |

## Optimization

Uploads use Cloudinary `quality: auto` + `fetch_format: auto`.

## Replace semantics

Singular categories (`logo`, `cover`, `avatar`, `profile`) auto-replace: new upload → delete previous Cloudinary asset → soft-delete old `MediaAsset`. Explicit `POST /uploads/replace` is also available.

## Client

```ts
await api.uploadFile(file, {
  entityType: 'business',
  entityId: businessId,
  category: 'gallery',
});

await api.replaceMedia(file, {
  entityType: 'business',
  entityId: businessId,
  category: 'logo',
});

await api.deleteMedia(publicId);
```

## Architecture

```
routes → MediaService → CloudinaryService
                ↓
           media_assets (Prisma)
```

- `CloudinaryService` — SDK adapter only
- `MediaService` — folder mapping, validation, DB, replace/delete
- Domain routes (owner businesses, etc.) call `mediaService` only
