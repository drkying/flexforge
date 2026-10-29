import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { config, ALLOWED_MIME } from "@/lib/config";
import { isAdmin } from "@/lib/admin";
import { costFor, getSettings } from "@/lib/settings";
import { getCurrentUser, getOrCreateUser } from "@/lib/session";
import { storage } from "@/lib/storage";
import { buildPrompt, buildPresetPrompt } from "@/lib/prompt";
import { findUsablePreset } from "@/lib/presets";
import { INTENSITY_IDS, STYLE_IDS } from "@/lib/options";
import { enqueueJob } from "@/lib/cf";
import { defaultModelId, listModels } from "@/lib/models";
import crypto from "node:crypto";
import { failIfStale, newKey, normalizeUpload, publicJob, runJob } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OptionsSchema = z.object({
  intensity: z.enum(INTENSITY_IDS, { errorMap: () => ({ message: "无效的肌肉强度选项" }) }),
  style: z.enum(STYLE_IDS, { errorMap: () => ({ message: "无效的体型风格选项" }) }),
  keepClothing: z.enum(["true", "false"]).transform((v) => v === "true"),
  quality: z.enum(["standard", "hd"]).default("standard"),
  preset: z.string().max(64).regex(/^[a-z0-9-]*$/, "无效的风格").optional(),
  consent: z.literal("true", { errorMap: () => ({ message: "请先确认照片授权声明" }) }),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ jobs: [] });
  const jobs = await prisma.job.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ jobs: (await Promise.all(jobs.map(failIfStale))).map(publicJob) });
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "请求格式错误，请使用 multipart/form-data" }, { status: 400 });
  }

  const settings = await getSettings();
  const admin = await isAdmin();
  const current = await getCurrentUser();
  // 关闭游客模式后，未注册（匿名）会话不能生成；管理员不受限
  if (!settings.guestMode && !admin && !current?.email) {
    return NextResponse.json({ error: "请先登录或注册后再生成", code: "LOGIN_REQUIRED" }, { status: 401 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "请上传一张照片" }, { status: 400 });
  if (!ALLOWED_MIME.includes(file.type as (typeof ALLOWED_MIME)[number])) {
    return NextResponse.json({ error: "仅支持 JPG / PNG / WebP 图片" }, { status: 415 });
  }
  if (file.size > settings.maxUploadMb * 1024 * 1024) {
    return NextResponse.json({ error: `图片不能超过 ${settings.maxUploadMb}MB` }, { status: 413 });
  }

  const parsed = OptionsSchema.safeParse({
    intensity: form.get("intensity") || settings.defaultIntensity,
    quality: (settings.qualityTierEnabled && form.get("quality")) || "standard",
    style: form.get("style") ?? "natural",
    keepClothing: form.get("keepClothing") ?? "true",
    consent: form.get("consent"),
    preset: (form.get("preset") as string | null) || undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "参数错误" }, { status: 400 });
  }

  const { intensity, style, keepClothing, quality, preset: presetSlug } = parsed.data;

  // 模型选择仅管理员可用：普通用户提交的 models 一律忽略，始终使用站点默认模型
  let models: string[] = [defaultModelId()];
  if (admin) {
    const requested = form
      .getAll("models")
      .flatMap((v) => String(v).split(","))
      .map((v) => v.trim())
      .filter(Boolean);
    if (requested.length) {
      const allowed = new Set(listModels().map((m) => m.id));
      const bad = requested.find((m) => !allowed.has(m));
      if (bad) return NextResponse.json({ error: `不支持的模型：${bad}` }, { status: 400 });
      models = [...new Set(requested)].slice(0, 12);
    }
  }
  // 仅管理员可见的模板对普通用户等同于不存在
  const preset = presetSlug ? await findUsablePreset(presetSlug) : null;
  if (presetSlug && !preset) {
    return NextResponse.json({ error: "所选风格不存在或已下架，请重新选择" }, { status: 400 });
  }

  const user = await getOrCreateUser();
  const cost = admin ? 0 : costFor(settings, quality);
  if (!admin) {
    // 冷却时间（注册用户与游客分别设置）
    const cooldown = user.email ? settings.cooldownUserSeconds : settings.cooldownGuestSeconds;
    if (cooldown > 0) {
      const last = await prisma.job.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
      const wait = last ? Math.ceil(cooldown - (Date.now() - last.createdAt.getTime()) / 1000) : 0;
      if (wait > 0) {
        return NextResponse.json({ error: `操作太快了，请 ${wait} 秒后再试`, code: "COOLDOWN", retryAfter: wait }, { status: 429, headers: { "Retry-After": String(wait) } });
      }
    }
    // 每日次数（滚动 24 小时）
    if (settings.dailyQuota > 0) {
      const since = new Date(Date.now() - 24 * 3600 * 1000);
      const recent = await prisma.job.count({ where: { userId: user.id, createdAt: { gte: since } } });
      if (recent >= settings.dailyQuota) {
        return NextResponse.json({ error: `24 小时内最多生成 ${settings.dailyQuota} 次，请稍后再试`, code: "DAILY_QUOTA" }, { status: 429 });
      }
    }
    // 积分（仅当每次生成消耗 > 0 时）：原子扣减，余额不足则拒绝
    if (cost > 0) {
      const { count } = await prisma.user.updateMany({ where: { id: user.id, credits: { gte: cost } }, data: { credits: { decrement: cost } } });
      if (count === 0) {
        const hint = user.email ? "" : settings.registrationBonusCredits > 0 ? `，注册即送 ${settings.registrationBonusCredits} 积分` : "";
        return NextResponse.json({ error: `积分不足：本次需要 ${cost} 积分${hint}`, code: "INSUFFICIENT_CREDITS" }, { status: 402 });
      }
    }
  }

  let normalized;
  try {
    normalized = await normalizeUpload(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    if (cost > 0) await prisma.user.update({ where: { id: user.id }, data: { credits: { increment: cost } } });
    const msg = e instanceof Error && /仅支持|尺寸/.test(e.message) ? e.message : "无法读取该图片，请换一张试试";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const inputKey = newKey(user.id, "input");
  await storage().put(inputKey, normalized.image, "image/png");

  const prompt = preset
    ? buildPresetPrompt(preset, { intensity, style, keepClothing })
    : buildPrompt({ intensity, style, keepClothing });
  const batchId = models.length > 1 ? crypto.randomUUID() : null;
  // 每个模型各建一个 Job（共用同一份输入图），分别投递队列，互相独立成功 / 失败
  const jobs = [];
  for (const model of models) {
    jobs.push(
      await prisma.job.create({
        data: {
          userId: user.id,
          provider: config.aiProvider,
          model: config.aiProvider === "xai" || config.aiProvider === "grok" ? model : null,
          batchId,
          intensity,
          style,
          keepClothing,
          presetSlug: preset?.slug ?? null,
          aspectRatio: preset && preset.mode !== "body" && preset.aspectRatio !== "free" ? preset.aspectRatio : null,
          quality,
          creditsCharged: cost,
          prompt,
          inputKey,
          inputMime: file.type,
          sizeBytes: file.size,
          width: normalized.width,
          height: normalized.height,
        },
      }),
    );
  }

  // 不阻塞请求：投递到 Queues，由 consumer 长时运行（真实 AI 可能耗时几十秒到几分钟），前端轮询任务状态
  await Promise.all(jobs.map((j) => enqueueJob(j.id, () => runJob(j.id))));

  return NextResponse.json({ job: publicJob(jobs[0]), jobs: jobs.map(publicJob) }, { status: 202 });
}
