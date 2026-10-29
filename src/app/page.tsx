import { Studio } from "@/components/Studio";
import { config } from "@/lib/config";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/session";
import { findUsablePreset } from "@/lib/presets";
import { defaultModelId, listModels } from "@/lib/models";
import { getSettings, publicSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ style?: string }> }) {
  const { style } = await searchParams;
  const [p, settings, user, admin] = await Promise.all([
    style ? findUsablePreset(style).catch(() => null) : null,
    getSettings(),
    getCurrentUser(),
    isAdmin(),
  ]);
  const [sub, mode] = p
    ? await Promise.all([
        prisma.subCategory.findUnique({ where: { id: p.category }, select: { name: true } }),
        p.playModeId ? prisma.playMode.findUnique({ where: { id: p.playModeId }, select: { name: true } }) : null,
      ])
    : [null, null];
  const initialPreset = p
    ? {
        slug: p.slug,
        name: p.name,
        categoryLabel: sub?.name ?? p.category,
        modeLabel: mode?.name ?? null,
        description: p.description,
        intensity: p.intensity,
        afterImage: p.afterImage,
        mode: p.mode,
        aspectRatio: p.aspectRatio,
        uploadHint: p.uploadHint,
        adminOnly: p.visibility === "admin",
      }
    : null;
  return (
    <div className="space-y-8">
      <section className="max-w-3xl">
        <p className="mb-2 inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-600/20 dark:text-brand-400">
          AI 身材重塑
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          练成之后的你，提前看一眼。
        </h1>
        <p className="mt-3 text-stone-600 dark:text-stone-400">
          上传一张照片，选好想要的肌肉强度和体型风格。FlexForge 只改动身体线条，脸、发型、背景和光线都保持原样。
        </p>
      </section>
      <div id="studio" className="scroll-mt-20">
        <Studio key={initialPreset?.slug ?? "none"} settings={publicSettings(settings)}
          provider={config.aiProvider}
          initialPreset={initialPreset}
          loggedIn={!!user?.email}
          isAdmin={admin}
          models={admin ? listModels().map(({ id, label, kind, note }) => ({ id, label, kind, note })) : []}
          defaultModel={admin ? defaultModelId() : ""}
        />
      </div>
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["🧑", "身份不变", "提示词明确约束保留五官、表情与发型，只调整身材。"],
          ["🖼️", "背景不动", "构图、姿势、光线与背景尽量与原图一致，方便前后对比。"],
          ["🔒", "仅自己可见", "作品只对当前会话或账号可见，可随时在“我的作品”中删除。"],
        ].map(([icon, title, text]) => (
          <div key={title} className="card p-5">
            <div className="text-2xl">{icon}</div>
            <h3 className="mt-2 font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-stone-500">{text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
