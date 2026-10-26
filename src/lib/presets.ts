import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { isAdmin } from "./admin";

export const ASPECT_RATIOS = ["free", "1:1", "3:4", "4:3"] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];
export const UPLOAD_HINTS = ["大头照", "半身照", "全身照"] as const;
/** 提示词构建方式 */
export const PRESET_MODES = ["body", "scene", "creative"] as const;
export const PLAY_MODE_KINDS = ["body", "creative"] as const;

/**
 * 风格可见性过滤：
 * - visibility=admin 的模板只对已登录管理后台的会话可见、可用；
 * - 所属玩法被停用时，风格对所有人隐藏（管理员也一样，便于预览“停用”效果）。
 * 所有读取风格的地方（灵感广场、效果展示、首页预选、生成接口、/api/presets）都必须经过这里。
 */
export function visibleWhere(admin: boolean): Prisma.StylePresetWhereInput {
  return {
    enabled: true,
    ...(admin ? {} : { visibility: "public" }),
    OR: [{ playModeId: null }, { playMode: { is: { enabled: true } } }],
  };
}

/** 按 slug 查找当前会话可用的风格；不可见时返回 null（与“不存在”一致，避免泄露） */
export async function findUsablePreset(slug: string) {
  const admin = await isAdmin();
  return prisma.stylePreset.findFirst({ where: { slug, ...visibleWhere(admin) } });
}

/** 启用中的玩法及其子分类（按排序） */
export async function loadPlayModes(opts: { includeDisabled?: boolean } = {}) {
  return prisma.playMode.findMany({
    where: opts.includeDisabled ? {} : { enabled: true },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    include: {
      subCategories: {
        where: opts.includeDisabled ? {} : { enabled: true },
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      },
    },
  });
}

/** 子分类 id → 名称 */
export async function subCategoryLabel(id: string) {
  const c = await prisma.subCategory.findUnique({ where: { id }, select: { name: true } });
  return c?.name ?? id;
}
