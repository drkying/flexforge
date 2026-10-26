import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { config, ALLOWED_MIME } from "@/lib/config";
import { getCurrentUser, getOrCreateUser } from "@/lib/session";
import { storage } from "@/lib/storage";
import { buildPrompt, buildScenePrompt } from "@/lib/prompt";
import { findUsablePreset } from "@/lib/presets";
import { INTENSITY_IDS, STYLE_IDS } from "@/lib/options";
import { newKey, normalizeUpload, publicJob, runJob } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OptionsSchema = z.object({
  intensity: z.enum(INTENSITY_IDS, { errorMap: () => ({ message: "无效的肌肉强度选项" }) }),
  style: z.enum(STYLE_IDS, { errorMap: () => ({ message: "无效的体型风格选项" }) }),
  keepClothing: z.enum(["true", "false"]).transform((v) => v === "true"),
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
  return NextResponse.json({ jobs: jobs.map(publicJob) });
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "请求格式错误，请使用 multipart/form-data" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "请上传一张照片" }, { status: 400 });
  if (!ALLOWED_MIME.includes(file.type as (typeof ALLOWED_MIME)[number])) {
    return NextResponse.json({ error: "仅支持 JPG / PNG / WebP 图片" }, { status: 415 });
  }
  if (file.size > config.maxUploadMb * 1024 * 1024) {
    return NextResponse.json({ error: `图片不能超过 ${config.maxUploadMb}MB` }, { status: 413 });
  }

  const parsed = OptionsSchema.safeParse({
    intensity: form.get("intensity") ?? "medium",
    style: form.get("style") ?? "natural",
    keepClothing: form.get("keepClothing") ?? "true",
    consent: form.get("consent"),
    preset: (form.get("preset") as string | null) || undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "参数错误" }, { status: 400 });
  }

  const user = await getOrCreateUser();
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const recent = await prisma.job.count({ where: { userId: user.id, createdAt: { gte: since } } });
  if (recent >= config.dailyLimit) {
    return NextResponse.json({ error: `24 小时内最多生成 ${config.dailyLimit} 次，请稍后再试` }, { status: 429 });
  }

  let normalized;
  try {
    normalized = await normalizeUpload(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    const msg = e instanceof Error && /仅支持|尺寸/.test(e.message) ? e.message : "无法读取该图片，请换一张试试";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const inputKey = newKey(user.id, "input");
  await storage().put(inputKey, normalized.image, "image/png");

  const { intensity, style, keepClothing, preset: presetSlug } = parsed.data;
  // 仅管理员可见的模板对普通用户等同于不存在
  const preset = presetSlug ? await findUsablePreset(presetSlug) : null;
  if (presetSlug && !preset) {
    return NextResponse.json({ error: "所选风格不存在或已下架，请重新选择" }, { status: 400 });
  }
  const job = await prisma.job.create({
    data: {
      userId: user.id,
      provider: config.aiProvider,
      intensity,
      style,
      keepClothing,
      presetSlug: preset?.slug ?? null,
      aspectRatio: preset?.mode === "scene" && preset.aspectRatio !== "free" ? preset.aspectRatio : null,
      prompt:
        preset?.mode === "scene"
          ? buildScenePrompt({ fragment: preset.promptFragment, aspectRatio: preset.aspectRatio })
          : buildPrompt({ intensity, style, keepClothing, presetFragment: preset?.promptFragment }),
      inputKey,
      inputMime: file.type,
      sizeBytes: file.size,
      width: normalized.width,
      height: normalized.height,
    },
  });

  // 不阻塞请求：在后台执行，前端轮询任务状态
  void runJob(job.id);

  return NextResponse.json({ job: publicJob(job) }, { status: 202 });
}
