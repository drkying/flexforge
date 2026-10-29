// 幂等种子：只创建缺失的风格与展示，不覆盖管理员在后台做过的修改。
// 用法：node prisma/seed.mjs（Docker 容器启动时会在迁移后自动执行）
import { PrismaClient } from "@prisma/client";
import { STYLES, SHOWCASES, SCENE_TEMPLATES, PLAY_MODES, SUB_CATEGORIES, CREATIVE_PRESETS } from "./seed-data.mjs";
import { MYOJBK_PRESETS, MYOJBK_SUB_CATEGORIES, MYOJBK_PROMPT_PLACEHOLDER, MYOJBK_VISIBILITY } from "./seed-myojbk.mjs";

const prisma = new PrismaClient();

async function main() {
  // 玩法与子分类：只创建缺失项，不覆盖后台改过的名称 / 排序 / 启用状态
  let createdModes = 0;
  for (const m of PLAY_MODES) {
    if (await prisma.playMode.findUnique({ where: { id: m.id }, select: { id: true } })) continue;
    await prisma.playMode.create({ data: m });
    createdModes++;
  }
  for (const c of SUB_CATEGORIES) {
    if (await prisma.subCategory.findUnique({ where: { id: c.id }, select: { id: true } })) continue;
    await prisma.subCategory.create({ data: c });
    createdModes++;
  }

  // 从 myojbk.com 迁入的子分类（只创建缺失项）
  for (const c of MYOJBK_SUB_CATEGORIES) {
    if (await prisma.subCategory.findUnique({ where: { id: c.id }, select: { id: true } })) continue;
    await prisma.subCategory.create({ data: c });
    createdModes++;
  }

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

  // 公开的创意玩法
  for (const [i, t] of CREATIVE_PRESETS.entries()) {
    const exists = await prisma.stylePreset.findUnique({ where: { slug: t.slug }, select: { id: true } });
    if (exists) continue;
    await prisma.stylePreset.create({
      data: {
        slug: t.slug,
        name: t.name,
        nameEn: t.nameEn,
        category: t.category,
        playModeId: t.modeId,
        description: t.description,
        descriptionEn: t.descriptionEn,
        promptFragment: t.promptFragment,
        mode: t.mode,
        visibility: "public",
        aspectRatio: t.aspectRatio,
        uploadHint: t.uploadHint,
        beforeImage: `/seed/creative-${t.slug}-before.webp`,
        afterImage: `/seed/creative-${t.slug}-after.webp`,
        sortOrder: 2000 + (i + 1) * 10,
      },
    });
    createdStyles++;
  }

  // 从 myojbk.com 迁入的预设（幂等：已有 slug 不覆盖；提示词见 seed-myojbk.mjs，默认仅管理员可见）
  for (const [i, t] of MYOJBK_PRESETS.entries()) {
    const exists = await prisma.stylePreset.findUnique({ where: { slug: t.slug }, select: { id: true } });
    if (exists) continue;
    await prisma.stylePreset.create({
      data: {
        slug: t.slug,
        name: t.name,
        nameEn: t.nameEn,
        category: t.category,
        playModeId: t.modeId,
        description: t.description,
        descriptionEn: t.descriptionEn,
        promptFragment: t.promptFragment,
        mode: t.mode,
        visibility: MYOJBK_VISIBILITY,
        aspectRatio: t.aspectRatio,
        uploadHint: t.uploadHint,
        afterImage: `/seed/${t.slug}-after.webp`,
        sortOrder: 3000 + (i + 1) * 10,
      },
    });
    createdStyles++;
  }

  // 旧数据回填：没有玩法的风格按 mode 归入 body / scene
  await prisma.stylePreset.updateMany({ where: { playModeId: null, mode: "body" }, data: { playModeId: "body" } });
  await prisma.stylePreset.updateMany({ where: { playModeId: null, mode: "scene" }, data: { playModeId: "scene" } });
  await prisma.stylePreset.updateMany({ where: { playModeId: null, mode: "creative" }, data: { playModeId: "creative" } });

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
  console.log(`[seed] 新增玩法/子分类 ${createdModes} 个，新增风格 ${createdStyles} 个，新增效果展示 ${createdShowcases} 条`);
}

main()
  .catch((e) => {
    console.error("[seed] 失败：", e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
