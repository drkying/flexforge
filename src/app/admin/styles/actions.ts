"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { INTENSITY_IDS } from "@/lib/options";
import { ASPECT_RATIOS, PRESET_MODES, UPLOAD_HINTS } from "@/lib/presets";

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("未登录管理后台");
}

function refresh() {
  revalidatePath("/admin/styles");
  revalidatePath("/inspiration");
  revalidatePath("/showcase");
}

const StyleSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "名称不能为空").max(40),
  category: z.string().min(1).max(64),
  description: z.string().trim().min(1, "描述不能为空").max(300),
  promptFragment: z.string().trim().min(1, "提示词片段不能为空").max(600),
  intensity: z.enum(INTENSITY_IDS),
  sortOrder: z.coerce.number().int().min(-100000).max(100000),
  beforeImage: z.string().trim().max(500).optional(),
  afterImage: z.string().trim().max(500).optional(),
  enabled: z.string().optional(),
  mode: z.enum(PRESET_MODES),
  visibility: z.enum(["public", "admin"]),
  aspectRatio: z.enum(ASPECT_RATIOS),
  uploadHint: z.union([z.enum(UPLOAD_HINTS), z.literal("")]).optional(),
  nameEn: z.string().trim().max(60).optional(),
  descriptionEn: z.string().trim().max(400).optional(),
});

export async function updateStyle(formData: FormData) {
  await requireAdmin();
  const d = StyleSchema.parse(Object.fromEntries(formData));
  // 子分类必须存在；玩法由子分类决定
  const sub = await prisma.subCategory.findUnique({ where: { id: d.category }, select: { modeId: true } });
  if (!sub) throw new Error("子分类不存在");
  await prisma.stylePreset.update({
    where: { id: d.id },
    data: {
      name: d.name,
      category: d.category,
      playModeId: sub.modeId,
      description: d.description,
      promptFragment: d.promptFragment,
      intensity: d.intensity,
      sortOrder: d.sortOrder,
      beforeImage: d.beforeImage || null,
      afterImage: d.afterImage || null,
      enabled: d.enabled === "on",
      mode: d.mode,
      visibility: d.visibility,
      aspectRatio: d.aspectRatio,
      uploadHint: d.uploadHint || null,
      nameEn: d.nameEn || null,
      descriptionEn: d.descriptionEn || null,
    },
  });
  refresh();
}

export async function toggleStyle(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const s = await prisma.stylePreset.findUnique({ where: { id }, select: { enabled: true } });
  if (s) await prisma.stylePreset.update({ where: { id }, data: { enabled: !s.enabled } });
  refresh();
}

export async function toggleVisibility(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const s = await prisma.stylePreset.findUnique({ where: { id }, select: { visibility: true } });
  if (s) await prisma.stylePreset.update({ where: { id }, data: { visibility: s.visibility === "admin" ? "public" : "admin" } });
  refresh();
}

export async function toggleShowcase(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const s = await prisma.showcase.findUnique({ where: { id }, select: { enabled: true } });
  if (s) await prisma.showcase.update({ where: { id }, data: { enabled: !s.enabled } });
  refresh();
}
