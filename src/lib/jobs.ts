import crypto from "node:crypto";
import { parseAspect } from "./aspect";
import { cropToAspect, fitInside, imageInfo, transformImage } from "./image";
import { prisma } from "./db";
import { storage } from "./storage";
import { getProvider } from "./providers";

const MAX_EDGE = 2048;

/** 校验并规范化上传的图片：按 EXIF 转正、限制最长边、去除元数据、统一为 PNG。 */
export async function normalizeUpload(buf: Buffer) {
  const meta = await imageInfo(buf);
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) {
    throw new Error("仅支持 JPG / PNG / WebP 图片");
  }
  if (!meta.width || !meta.height || meta.width < 256 || meta.height < 256) {
    throw new Error("图片尺寸太小，至少需要 256×256 像素");
  }
  // Images binding 会按 EXIF 方向转正、去除元数据；限制最长边并统一为 PNG
  const data = await fitInside(buf, MAX_EDGE, "png");
  const info = await imageInfo(data);
  return { image: data, width: info.width, height: info.height };
}

export function newKey(userId: string, kind: "input" | "output", ext = "png") {
  const d = new Date();
  const day = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  return `${kind}/${day}/${userId}/${crypto.randomUUID()}.${ext}`;
}

/** 执行一次生成任务（由路由通过 ctx.waitUntil 放到后台运行）。 */
export async function runJob(jobId: string) {
  const started = Date.now();
  // 只处理排队中的任务（队列重复投递 / 重试时不会重复调用 AI）
  const claimed = await prisma.job.updateMany({ where: { id: jobId, status: "QUEUED" }, data: { status: "PROCESSING" } });
  if (claimed.count === 0) return;
  const job = await prisma.job.findUniqueOrThrow({ where: { id: jobId } });
  try {
    const input = await storage().get(job.inputKey);
    if (!input) throw new Error("找不到原图");
    const provider = getProvider(job.provider);
    // 固定画幅：输入与目标比例不同时，模型会把人物拉伸变形，所以先把输入裁成目标比例再发送
    const target = parseAspect(job.aspectRatio);
    let sendImage: Buffer = input;
    let sendW = job.width ?? 0;
    let sendH = job.height ?? 0;
    if (target && sendW && sendH) {
      const c = await cropToAspect(input, target, { width: sendW, height: sendH });
      sendImage = c.image;
      sendW = c.width;
      sendH = c.height;
    }
    const result = await provider.edit({
      image: sendImage,
      width: sendW,
      height: sendH,
      prompt: job.prompt,
      aspectRatio: job.aspectRatio,
      quality: job.quality === "hd" ? "hd" : "standard",
    });
    // 统一输出尺寸与原图一致，方便前后对比
    let out = result.image;
    // 固定画幅时保留模型输出的比例（仅限制最长边）
    if (target) {
      out = await fitInside(result.image, 2048, "png");
    } else if (job.width && job.height) {
      // 跟随原图：模型输出比例与原图接近（±3%）时才缩放裁回原图尺寸；
      // 否则只限制最长边，避免强行 cover 造成严重裁切
      const o = await imageInfo(result.image);
      const same = o.width > 0 && o.height > 0 && Math.abs(o.width / o.height / (job.width / job.height) - 1) < 0.03;
      out = same
        ? await transformImage(result.image, { width: job.width, height: job.height, fit: "cover" }, "png")
        : await fitInside(result.image, 2048, "png");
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

/** waitUntil 被平台中断（或 Worker 被回收）会留下永远处于处理中的任务：超时后标记失败并退回积分。 */
const STALE_MS = 10 * 60 * 1000;
export async function failIfStale<T extends { id: string; status: string; updatedAt: Date; userId: string; creditsCharged: number }>(job: T): Promise<T> {
  if ((job.status !== "QUEUED" && job.status !== "PROCESSING") || Date.now() - job.updatedAt.getTime() < STALE_MS) return job;
  const { count } = await prisma.job.updateMany({
    where: { id: job.id, status: job.status as "QUEUED" | "PROCESSING" },
    data: { status: "FAILED", error: "生成超时（后台任务被中断），请重试" },
  });
  if (count > 0 && job.creditsCharged > 0) {
    await prisma.user.update({ where: { id: job.userId }, data: { credits: { increment: job.creditsCharged } } }).catch(() => {});
  }
  return { ...job, status: "FAILED", error: "生成超时（后台任务被中断），请重试" };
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
