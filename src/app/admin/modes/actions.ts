"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { PLAY_MODE_KINDS } from "@/lib/presets";

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("未登录管理后台");
}
function refresh() {
  for (const p of ["/admin/modes", "/admin/styles", "/admin/settings", "/inspiration", "/"]) revalidatePath(p);
}

const Slug = z.string().trim().regex(/^[a-z0-9-]{2,32}$/, "id 只能包含小写字母、数字和短横线（2–32 位）");
const Text = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const ModeSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "名称不能为空").max(20),
  nameEn: Text(40),
  description: Text(120),
  kind: z.enum(PLAY_MODE_KINDS),
  order: z.coerce.number().int().min(-100000).max(100000),
  enabled: z.string().optional(),
});

export async function updateMode(formData: FormData) {
  await requireAdmin();
  const d = ModeSchema.parse(Object.fromEntries(formData));
  await prisma.playMode.update({
    where: { id: d.id },
    data: { name: d.name, nameEn: d.nameEn, description: d.description, kind: d.kind, order: d.order, enabled: d.enabled === "on" },
  });
  refresh();
}

export async function createMode(formData: FormData) {
  await requireAdmin();
  const d = ModeSchema.extend({ id: Slug }).parse(Object.fromEntries(formData));
  await prisma.playMode.create({
    data: { id: d.id, name: d.name, nameEn: d.nameEn, description: d.description, kind: d.kind, order: d.order, enabled: true },
  });
  refresh();
}

export async function toggleMode(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const m = await prisma.playMode.findUnique({ where: { id }, select: { enabled: true } });
  if (m) await prisma.playMode.update({ where: { id }, data: { enabled: !m.enabled } });
  refresh();
}

/** 上移 / 下移：与相邻项交换排序值，并整体重排为 10、20、30… */
async function reorder<T extends { id: string }>(list: T[], id: string, dir: "up" | "down", save: (id: string, order: number) => Promise<unknown>) {
  const i = list.findIndex((x) => x.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  await Promise.all(next.map((x, k) => save(x.id, (k + 1) * 10)));
}

export async function moveMode(formData: FormData) {
  await requireAdmin();
  const list = await prisma.playMode.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true } });
  await reorder(list, String(formData.get("id")), formData.get("dir") === "up" ? "up" : "down", (id, order) =>
    prisma.playMode.update({ where: { id }, data: { order } }),
  );
  refresh();
}

const SubSchema = z.object({
  id: z.string().min(1),
  modeId: z.string().min(1),
  name: z.string().trim().min(1, "名称不能为空").max(20),
  nameEn: Text(40),
  description: Text(120),
  order: z.coerce.number().int().min(-100000).max(100000),
  enabled: z.string().optional(),
});

export async function updateSub(formData: FormData) {
  await requireAdmin();
  const d = SubSchema.parse(Object.fromEntries(formData));
  await prisma.subCategory.update({
    where: { id: d.id },
    data: { modeId: d.modeId, name: d.name, nameEn: d.nameEn, description: d.description, order: d.order, enabled: d.enabled === "on" },
  });
  // 子分类换了所属玩法时，同步其下风格的玩法
  await prisma.stylePreset.updateMany({ where: { category: d.id }, data: { playModeId: d.modeId } });
  refresh();
}

export async function createSub(formData: FormData) {
  await requireAdmin();
  const d = SubSchema.extend({ id: Slug }).parse(Object.fromEntries(formData));
  await prisma.subCategory.create({
    data: { id: d.id, modeId: d.modeId, name: d.name, nameEn: d.nameEn, description: d.description, order: d.order, enabled: true },
  });
  refresh();
}

export async function toggleSub(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const c = await prisma.subCategory.findUnique({ where: { id }, select: { enabled: true } });
  if (c) await prisma.subCategory.update({ where: { id }, data: { enabled: !c.enabled } });
  refresh();
}

export async function moveSub(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const sub = await prisma.subCategory.findUnique({ where: { id }, select: { modeId: true } });
  if (!sub) return;
  const list = await prisma.subCategory.findMany({ where: { modeId: sub.modeId }, orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true } });
  await reorder(list, id, formData.get("dir") === "up" ? "up" : "down", (sid, order) =>
    prisma.subCategory.update({ where: { id: sid }, data: { order } }),
  );
  refresh();
}
