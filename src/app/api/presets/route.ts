import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { visibleWhere } from "@/lib/presets";

export const dynamic = "force-dynamic";

/** 当前会话可用的风格 / 模板列表（仅管理员可见的模板只返回给已登录后台的会话） */
export async function GET() {
  const admin = await isAdmin();
  const presets = await prisma.stylePreset.findMany({
    where: visibleWhere(admin),
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      slug: true, name: true, nameEn: true, category: true, playModeId: true, mode: true, visibility: true,
      description: true, descriptionEn: true, intensity: true, aspectRatio: true, uploadHint: true,
      beforeImage: true, afterImage: true,
    },
  });
  return NextResponse.json({ admin, presets });
}
