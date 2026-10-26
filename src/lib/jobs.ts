import crypto from "node:crypto";
import sharp from "sharp";
import { prisma } from "./db";
import { storage } from "./storage";
import { getProvider } from "./providers";

const MAX_EDGE = 2048;

/** 校验并规范化上传的图片：按 EXIF 转正、限制最长边、去除元数据、统一为 PNG。 */
export async function normalizeUpload(buf: Buffer) {
  const meta = await sharp(buf, { failOn: "error" }).metadata();
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) {
    throw new Error("仅支持 JPG / PNG / WebP 图片");
  }
  if (!meta.width || !meta.height || meta.width < 256 || meta.height < 256) {
    throw new Error("图片尺寸太小，至少需要 256×256 像素");
  }
  const { data, info } = await sharp(buf)
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { image: data, width: info.width, height: info.height };
}

export function newKey(userId: string, kind: "input" | "output", ext = "png") {
  const d = new Date();
  const day = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  return `${kind}/${day}/${userId}/${crypto.randomUUID()}.${ext}`;
}

/** 后台执行一次生成任务（在当前 Node 进程内异步运行）。 */
export async function runJob(jobId: string) {
  const started = Date.now();
  const job = await prisma.job.update({ where: { id: jobId }, data: { status: "PROCESSING" } });
  try {
    const input = await storage().get(job.inputKey);
    if (!input) throw new Error("找不到原图");
    const provider = getProvider(job.provider);
    const result = await provider.edit({
      image: input,
      width: job.width ?? 0,
      height: job.height ?? 0,
      prompt: job.prompt,
      aspectRatio: job.aspectRatio,
      quality: job.quality === "hd" ? "hd" : "standard",
    });
    // 统一输出尺寸与原图一致，方便前后对比
    let out = result.image;
    // 场景模板指定了画幅时保留模型输出的比例（仅限制最长边）
    const fixedAspect = job.aspectRatio && job.aspectRatio !== "free";
    if (fixedAspect) {
      out = await sharp(result.image)
        .resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer();
    } else if (job.width && job.height) {
      out = await sharp(result.image)
        .resize(job.width, job.height, { fit: "cover", position: "centre" })
        .png()
        .toBuffer();
    }
    const outputKey = newKey(job.userId, "output");
    await storage().put(outputKey, out, "image/png");
    await prisma.job.update({
      where: { id: jobId },
      data: { status: "SUCCEEDED", outputKey, durationMs: Date.now() - started },
    });
  } catch (err) {
    console.error(`[job ${jobId}]`, err);
    await prisma.job.update({
      where: { id: jobId },
      data: {
        status: "FAILED",
        error: (err instanceof Error ? err.message : String(err)).slice(0, 500),
        durationMs: Date.now() - started,
      },
    });
    // 失败退回本次扣除的积分
    if (job.creditsCharged > 0) {
      await prisma.user.update({ where: { id: job.userId }, data: { credits: { increment: job.creditsCharged } } }).catch(() => {});
    }
  }
}

export function publicJob(job: {
  id: string;
  status: string;
  intensity: string;
  style: string;
  keepClothing: boolean;
  presetSlug?: string | null;
  quality?: string;
  creditsCharged?: number;
  provider: string;
  error: string | null;
  outputKey: string | null;
  inputKey: string;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  createdAt: Date;
}) {
  return {
    id: job.id,
    status: job.status,
    intensity: job.intensity,
    style: job.style,
    keepClothing: job.keepClothing,
    presetSlug: job.presetSlug ?? null,
    quality: job.quality ?? "standard",
    creditsCharged: job.creditsCharged ?? 0,
    provider: job.provider,
    error: job.error,
    width: job.width,
    height: job.height,
    durationMs: job.durationMs,
    createdAt: job.createdAt.toISOString(),
    inputUrl: `/api/jobs/${job.id}/image?kind=input`,
    outputUrl: job.outputKey ? `/api/jobs/${job.id}/image?kind=output` : null,
  };
}

export type PublicJob = ReturnType<typeof publicJob>;
