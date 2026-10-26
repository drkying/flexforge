import Link from "next/link";
import { prisma } from "@/lib/db";
import { PRESET_CATEGORIES, labelOf } from "@/lib/options";
import { CompareSlider } from "@/components/CompareSlider";
import { isAdmin } from "@/lib/admin";
import { visibleWhere } from "@/lib/presets";

export const dynamic = "force-dynamic";
export const metadata = { title: "效果展示 · FlexForge 肌塑" };

export default async function ShowcasePage({ searchParams }: { searchParams: Promise<{ style?: string }> }) {
  const { style } = await searchParams;
  const items = await prisma.showcase.findMany({
    where: { enabled: true, style: visibleWhere(await isAdmin()) },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { style: true },
  });
  const styles = [...new Map(items.map((i) => [i.style.slug, i.style])).values()];
  const active = styles.some((s) => s.slug === style) ? style : undefined;
  const shown = active ? items.filter((i) => i.style.slug === active) : items;

  return (
    <div className="space-y-8">
      <section className="max-w-3xl">
        <h1 className="text-3xl font-extrabold tracking-tight">效果展示</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          拖动分割线看看重塑前后的差别。喜欢哪种，就点“用这个风格”试试自己的照片。
        </p>
      </section>

      <nav className="flex flex-wrap gap-2" aria-label="按风格筛选">
        <Chip href="/showcase" active={!active}>全部</Chip>
        {styles.map((s) => (
          <Chip key={s.slug} href={`/showcase?style=${s.slug}`} active={active === s.slug}>
            {s.name}
          </Chip>
        ))}
      </nav>

      {shown.length === 0 ? (
        <div className="card p-10 text-center text-stone-500">暂无展示</div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((i) => (
            <article key={i.id} className="card overflow-hidden p-3" data-showcase-style={i.style.slug}>
              <CompareSlider before={i.beforeImage} after={i.afterImage} />
              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold">{i.title}</h3>
                  <p className="text-xs text-stone-500">
                    {labelOf(PRESET_CATEGORIES, i.style.category)} · {i.style.name}
                    {i.caption ? ` · ${i.caption}` : ""}
                  </p>
                </div>
                <Link href={`/?style=${i.style.slug}#studio`} className="btn-ghost shrink-0 px-3 py-1.5 text-xs">
                  用这个风格
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="text-xs text-stone-400">展示图由 AI（Grok Imagine）生成，图中人物均为虚构的成年人，并非真实人物照片。</p>
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-3 py-1 text-sm transition ${
        active ? "border-brand-600 bg-brand-600 text-white" : "border-stone-300 hover:border-brand-400 dark:border-stone-700"
      }`}
    >
      {children}
    </Link>
  );
}
