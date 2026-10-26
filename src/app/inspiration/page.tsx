import Link from "next/link";
import { prisma } from "@/lib/db";
import { INTENSITIES, PRESET_CATEGORIES, labelOf } from "@/lib/options";
import { CompareSlider } from "@/components/CompareSlider";
import { isAdmin } from "@/lib/admin";
import { visibleWhere } from "@/lib/presets";

export const dynamic = "force-dynamic";
export const metadata = { title: "灵感广场 · FlexForge 肌塑" };

export default async function InspirationPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const admin = await isAdmin();
  const all = await prisma.stylePreset.findMany({
    where: visibleWhere(admin),
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  const usedCats = new Set(all.map((p) => p.category));
  const cats = PRESET_CATEGORIES.filter((c) => usedCats.has(c.id));
  const active = cats.some((c) => c.id === category) ? category : undefined;
  const presets = active ? all.filter((p) => p.category === active) : all;
  const groups = PRESET_CATEGORIES.map((c) => ({ ...c, items: presets.filter((p) => p.category === c.id) })).filter(
    (g) => g.items.length > 0,
  );
  const others = presets.filter((p) => !PRESET_CATEGORIES.some((c) => c.id === p.category));
  if (others.length) groups.push({ id: "other", label: "其他", desc: "", items: others } as never);

  return (
    <div className="space-y-8">
      <section className="max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight">灵感广场</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          不知道练成什么样？先挑一个目标体型。每个风格都配好了专属提示词，点“一键套用”就能直接拿自己的照片试。
        </p>
      </section>

      <nav className="flex flex-wrap gap-2" aria-label="风格分类">
        <CatLink href="/inspiration" active={!active}>全部</CatLink>
        {cats.map((c) => (
          <CatLink key={c.id} href={`/inspiration?category=${c.id}`} active={active === c.id}>
            {c.label}
          </CatLink>
        ))}
      </nav>

      {groups.length === 0 && <div className="card p-10 text-center text-stone-500">暂无可用风格</div>}

      {groups.map((g) => (
        <section key={g.id} className="space-y-4">
          <div>
            <h2 className="text-xl font-bold">{g.label}</h2>
            {g.desc && <p className="text-sm text-stone-500">{g.desc}</p>}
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
                      {p.mode === "scene" ? `${p.uploadHint ?? "半身照"} · ${p.aspectRatio === "free" ? "原比例" : p.aspectRatio}` : labelOf(INTENSITIES, p.intensity)}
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
      <p className="text-xs text-stone-400">示例图由 AI（Grok Imagine）生成，图中人物均为虚构的成年人，并非真实人物照片；实际效果取决于上传的照片与所用 AI 模型。</p>
    </div>
  );
}

function CatLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-4 py-1.5 text-sm transition ${
        active
          ? "border-brand-600 bg-brand-600 text-white"
          : "border-stone-300 hover:border-brand-400 dark:border-stone-700"
      }`}
    >
      {children}
    </Link>
  );
}
