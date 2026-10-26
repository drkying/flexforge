-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "aspectRatio" TEXT;

-- AlterTable
ALTER TABLE "StylePreset" ADD COLUMN     "aspectRatio" TEXT NOT NULL DEFAULT 'free',
ADD COLUMN     "descriptionEn" TEXT,
ADD COLUMN     "mode" TEXT NOT NULL DEFAULT 'body',
ADD COLUMN     "nameEn" TEXT,
ADD COLUMN     "uploadHint" TEXT,
ADD COLUMN     "visibility" TEXT NOT NULL DEFAULT 'public';

-- CreateIndex
CREATE INDEX "StylePreset_visibility_idx" ON "StylePreset"("visibility");
