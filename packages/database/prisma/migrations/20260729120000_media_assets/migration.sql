-- CreateTable
CREATE TABLE "media_assets" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "folder" TEXT NOT NULL,
    "secureUrl" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "assetId" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "format" TEXT,
    "bytes" INTEGER NOT NULL,
    "resourceType" TEXT NOT NULL,
    "mimeType" TEXT,
    "originalName" TEXT,
    "storage" TEXT NOT NULL DEFAULT 'cloudinary',
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_publicId_key" ON "media_assets"("publicId");

-- CreateIndex
CREATE INDEX "media_assets_entityType_entityId_idx" ON "media_assets"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "media_assets_entityType_entityId_category_idx" ON "media_assets"("entityType", "entityId", "category");

-- CreateIndex
CREATE INDEX "media_assets_publicId_idx" ON "media_assets"("publicId");

-- CreateIndex
CREATE INDEX "media_assets_deletedAt_idx" ON "media_assets"("deletedAt");

-- AlterTable
ALTER TABLE "business_images" ADD COLUMN "assetId" TEXT;
ALTER TABLE "business_images" ADD COLUMN "width" INTEGER;
ALTER TABLE "business_images" ADD COLUMN "height" INTEGER;
ALTER TABLE "business_images" ADD COLUMN "format" TEXT;
ALTER TABLE "business_images" ADD COLUMN "bytes" INTEGER;
ALTER TABLE "business_images" ADD COLUMN "resourceType" TEXT;
ALTER TABLE "business_images" ADD COLUMN "mediaAssetId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "business_images_mediaAssetId_key" ON "business_images"("mediaAssetId");

-- AddForeignKey
ALTER TABLE "business_images" ADD CONSTRAINT "business_images_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
