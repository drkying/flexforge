import Link from "next/link";
import { prisma } from "@/lib/db";
import { INTENSITIES, labelOf } from "@/lib/options";
import { CompareSlider } from "@/components/CompareSlider";
import { isAdmin } from "@/lib/admin";
import { loadPlayModes, visibleWhere } from "@/lib/presets";

export const dynamic = "force-dynamic";
export const metadata = { title: "灵感广场 · FlexForge 肌塑" };

type SP = { mode?: string; sub?: string; category?: string };

export default async function InspirationPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const admin = await isAdmin();
  const [modes, all] = await Promise.all([
    loadPlayModes(),
    prisma.stylePreset.findMany({ where: visibleWhere(admin), orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
  ]);

  // 只显示有可见风格的玩法与子分类；子分类停用时其下风格不在广场展示
  const tabs = modes
    .map((m) => {
      const subs = m.subCategories
        .map((c) => ({ ...c, items: all.filter((p) => p.playModeId === m.id && p.category === c.id) }))
        .filter((c) => c.items.length > 0);
      return { ...m, subs, count: subs.reduce((n, c) => n + c.items.length, 0) };
    })
    .filter((m) => m.count > 0);

  // 兼容旧链接 ?category=xxx
  const legacy = sp.category ? tabs.find((t) => t.subs.some((c) => c.id === sp.category)) : undefined;
  const active = tabs.find((t) => t.id === sp.mode) ?? legacy ?? tabs[0];
  const subId = sp.sub ?? (legacy ? sp.category : undefined);
  const activeSub = active?.subs.find((c) => c.id === subId);
  const groups = active ? (activeSub ? [activeSub] : active.subs) : [];

  return (
    <div className="space-y-8">
      <section className="max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight">灵感广场</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          先选一种玩法，再挑一个模板。每个模板都配好了专属提示词，点“一键套用”就能直接拿自己的照片试。
        </p>
      </section>

      {tabs.length > 1 && (
        <nav className="flex flex-wrap gap-2 border-b border-stone-200 pb-3 dark:border-stone-800" aria-label="玩法" data-testid="mode-tabs">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={`/inspiration?mode=${t.id}`}
              aria-current={active?.id === t.id ? "page" : undefined}
              data-mode={t.id}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active?.id === t.id ? "bg-stone-900 text-white dark:bg-white dark:text-stone-900" : "text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
              }`}
            >
              {t.name}
              <span className="ml-1.5 text-xs font-normal opacity-60">{t.count}</span>
            </Link>
          ))}
        </nav>
      )}
      {active?.description && <p className="-mt-4 text-sm text-stone-500">{active.description}</p>}

      {active && active.subs.length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="子分类">
          <CatLink href={`/inspiration?mode=${active.id}`} active={!activeSub}>全部</CatLink>
          {active.subs.map((c) => (
            <CatLink key={c.id} href={`/inspiration?mode=${active.id}&sub=${c.id}`} active={activeSub?.id === c.id}>
              {c.name}
            </CatLink>
          ))}
        </nav>
      )}

      {groups.length === 0 && <div className="card p-10 text-center text-stone-500">暂无可用风格</div>}

      {groups.map((g) => (
        <section key={g.id} className="space-y-4">
          <div>
            <h2 className="text-xl font-bold">
              {g.name}
              {g.nameEn && <span className="ml-2 text-sm font-normal text-stone-400">{g.nameEn}</span>}
            </h2>
            {g.description && <p className="text-sm text-stone-500">{g.description}</p>}
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {g.items.map((p) => (
              <article key={p.id} className="card flex flex-col overflow-hidden p-3" data-style={p.slug}>
                {p.beforeImage && p.afterImage ? (
                  <CompareSlider before={p.beforeImage} after={p.afterImage} />
                ) : (
                  <div className="flex aspect-[4/5] items-center justify-center rounded-xl bg-stone-100 text-4xl dark:bg-stone-800">💪</div>
                )}
                <div className="mt-3 flex flex-1 flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">
                      {p.name}
                      {p.nameEn && <span className="ml-1.5 text-xs font-normal text-stone-400">{p.nameEn}</span>}
                    </h3>
                    <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                      {p.mode !== "body"
                        ? `${p.uploadHint ?? "半身照"} · ${p.aspectRatio === "free" ? "原比例" : p.aspectRatio}`
                        : labelOf(INTENSITIES, p.intensity)}
                    </span>
                  </div>
                  {p.visibility === "admin" && (
                    <span className="mt-1 inline-block w-fit rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" data-admin-only>
                      🔒 仅管理员可见
                    </span>
                  )}
                  <p className="mt-1 flex-1 text-sm text-stone-500">{p.description}</p>
                  <Link href={`/?style=${p.slug}#studio`} className="btn-primary mt-3 w-full py-2 text-sm">
                    ⚡ 一键套用
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
      <p className="text-xs text-stone-400">示例图由 AI 生成，图中人物均为虚构的成年人，并非真实人物照片；实际效果取决于上传的照片与所用 AI 模型。</p>
    </div>
  );
}

function CatLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-4 py-1.5 text-sm transition ${
        active ? "border-brand-600 bg-brand-600 text-white" : "border-stone-300 hover:border-brand-400 dark:border-stone-700"
      }`}
    >
      {children}
    </Link>
  );
}
