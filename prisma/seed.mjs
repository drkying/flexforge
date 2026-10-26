// 幂等种子：只创建缺失的风格与展示，不覆盖管理员在后台做过的修改。
// 用法：node prisma/seed.mjs（Docker 容器启动时会在迁移后自动执行）
import { PrismaClient } from "@prisma/client";
import { STYLES, SHOWCASES, SCENE_TEMPLATES } from "./seed-data.mjs";

const prisma = new PrismaClient();

async function main() {
  let createdStyles = 0;
  for (const [i, s] of STYLES.entries()) {
    const exists = await prisma.stylePreset.findUnique({ where: { slug: s.slug }, select: { id: true } });
    if (exists) continue;
    await prisma.stylePreset.create({
      data: {
        slug: s.slug,
        name: s.name,
        category: s.category,
        description: s.description,
        promptFragment: s.promptFragment,
        intensity: s.intensity,
        beforeImage: `/seed/style-${s.slug}-before.webp`,
        afterImage: `/seed/style-${s.slug}-after.webp`,
        sortOrder: (i + 1) * 10,
      },
    });
    createdStyles++;
  }

  // 场景写真模板（默认仅管理员可见）
  for (const [i, t] of SCENE_TEMPLATES.entries()) {
    const exists = await prisma.stylePreset.findUnique({ where: { slug: t.slug }, select: { id: true } });
    if (exists) continue;
    await prisma.stylePreset.create({
      data: {
        slug: t.slug,
        name: t.name,
        nameEn: t.nameEn,
        category: "scene",
        description: t.description,
        descriptionEn: t.descriptionEn,
        promptFragment: t.promptFragment,
        mode: "scene",
        visibility: "admin",
        aspectRatio: t.aspectRatio,
        uploadHint: t.uploadHint,
        beforeImage: `/seed/scene-${t.slug}-before.webp`,
        afterImage: `/seed/scene-${t.slug}-after.webp`,
        sortOrder: 1000 + (i + 1) * 10,
      },
    });
    createdStyles++;
  }

  let createdShowcases = 0;
  if ((await prisma.showcase.count()) === 0) {
    for (const [i, sc] of SHOWCASES.entries()) {
      const style = await prisma.stylePreset.findUnique({ where: { slug: sc.style }, select: { id: true } });
      if (!style) continue;
      await prisma.showcase.create({
        data: {
          title: sc.title,
          caption: sc.caption,
          styleId: style.id,
          beforeImage: `/seed/showcase-${sc.variant}-before.webp`,
          afterImage: `/seed/showcase-${sc.variant}-after.webp`,
          sortOrder: (i + 1) * 10,
        },
      });
      createdShowcases++;
    }
  }
  console.log(`[seed] 新增风格 ${createdStyles} 个，新增效果展示 ${createdShowcases} 条`);
}

main()
  .catch((e) => {
    console.error("[seed] 失败：", e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
