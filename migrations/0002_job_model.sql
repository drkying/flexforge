-- 任务记录实际使用的模型与多模型批次
ALTER TABLE "Job" ADD COLUMN "model" TEXT;
ALTER TABLE "Job" ADD COLUMN "batchId" TEXT;
CREATE INDEX "Job_batchId_idx" ON "Job"("batchId");
