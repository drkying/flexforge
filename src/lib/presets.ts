import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { isAdmin } from "./admin";

export const ASPECT_RATIOS = ["free", "1:1", "3:4", "4:3"] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];
export const UPLOAD_HINTS = ["大头照", "半身照", "全身照"] as const;

/**
 * 风格可见性过滤：visibility=admin 的模板只对已登录管理后台的会话可见、可用。
 * 所有读取风格的地方（灵感广场、效果展示、首页预选、生成接口、/api/presets）都必须经过这里。
 */
export function visibleWhere(admin: boolean): Prisma.StylePresetWhereInput {
  return admin ? { enabled: true } : { enabled: true, visibility: "public" };
}

/** 按 slug 查找当前会话可用的风格；不可见时返回 null（与“不存在”一致，避免泄露） */
export async function findUsablePreset(slug: string) {
  const admin = await isAdmin();
  return prisma.stylePreset.findFirst({ where: { slug, ...visibleWhere(admin) } });
}
