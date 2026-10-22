-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "presetSlug" TEXT;

-- CreateTable
CREATE TABLE "StylePreset" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "promptFragment" TEXT NOT NULL,
    "intensity" TEXT NOT NULL DEFAULT 'medium',
    "beforeImage" TEXT,
    "afterImage" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StylePreset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Showcase" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "caption" TEXT,
    "styleId" TEXT NOT NULL,
    "beforeImage" TEXT NOT NULL,
    "afterImage" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Showcase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StylePreset_slug_key" ON "StylePreset"("slug");

-- CreateIndex
CREATE INDEX "StylePreset_enabled_category_sortOrder_idx" ON "StylePreset"("enabled", "category", "sortOrder");

-- CreateIndex
CREATE INDEX "Showcase_enabled_sortOrder_idx" ON "Showcase"("enabled", "sortOrder");

-- AddForeignKey
ALTER TABLE "Showcase" ADD CONSTRAINT "Showcase_styleId_fkey" FOREIGN KEY ("styleId") REFERENCES "StylePreset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
