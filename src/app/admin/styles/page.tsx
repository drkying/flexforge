import Link from "next/link";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { config } from "@/lib/config";
import { INTENSITIES, PRESET_CATEGORIES, labelOf } from "@/lib/options";
import { AdminLogin } from "@/components/AdminLogin";
import { toggleShowcase, toggleStyle, updateStyle } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "风格管理 · FlexForge 肌塑", robots: { index: false } };

export default async function AdminStylesPage() {
  if (!config.adminPassword) return <p className="text-stone-500">后台未启用：请设置环境变量 ADMIN_PASSWORD。</p>;
  if (!(await isAdmin())) return <AdminLogin />;

  const [styles, showcases] = await Promise.all([
    prisma.stylePreset.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }] }),
    prisma.showcase.findMany({ orderBy: { sortOrder: "asc" }, include: { style: { select: { name: true } } } }),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-2xl font-bold">风格管理</h1>
        <Link href="/admin" className="text-sm text-brand-600 hover:underline">← 返回任务列表</Link>
        <span className="text-sm text-stone-500">共 {styles.length} 个风格，启用 {styles.filter((s) => s.enabled).length} 个</span>
      </div>

      <section className="space-y-3">
        {styles.map((s) => (
          <details key={s.id} className="card p-4" data-admin-style={s.slug}>
            <summary className="flex cursor-pointer list-none items-center gap-3">
              {s.afterImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.afterImage} alt="" className="h-12 w-10 rounded object-cover" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-semibold">
                  {s.name} <span className="text-xs font-normal text-stone-400">{s.slug}</span>
                </div>
                <div className="text-xs text-stone-500">
                  {labelOf(PRESET_CATEGORIES, s.category)} · {labelOf(INTENSITIES, s.intensity)} · 排序 {s.sortOrder}
                </div>
              </div>
              <span className={`rounded-md px-2 py-0.5 text-xs ${s.enabled ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-stone-200 text-stone-600 dark:bg-stone-800"}`}>
                {s.enabled ? "已启用" : "已停用"}
              </span>
              <form action={toggleStyle}>
                <input type="hidden" name="id" value={s.id} />
                <button className="btn-ghost px-3 py-1 text-xs">{s.enabled ? "停用" : "启用"}</button>
              </form>
            </summary>
            <form action={updateStyle} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={s.id} />
              <Field label="名称"><input className="input" name="name" defaultValue={s.name} required maxLength={40} /></Field>
              <Field label="分类">
                <select className="input" name="category" defaultValue={s.category}>
                  {PRESET_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </Field>
              <Field label="默认强度">
                <select className="input" name="intensity" defaultValue={s.intensity}>
                  {INTENSITIES.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
                </select>
              </Field>
              <Field label="排序（越小越靠前）"><input className="input" name="sortOrder" type="number" defaultValue={s.sortOrder} /></Field>
              <Field label="简介（中文，展示给用户）" wide>
                <textarea className="input min-h-16" name="description" defaultValue={s.description} required maxLength={300} />
              </Field>
              <Field label="提示词片段（英文，会拼接进生成提示词）" wide>
                <textarea className="input min-h-16 font-mono text-xs" name="promptFragment" defaultValue={s.promptFragment} required maxLength={600} />
              </Field>
              <Field label="示例原图 URL"><input className="input" name="beforeImage" defaultValue={s.beforeImage ?? ""} /></Field>
              <Field label="示例效果图 URL"><input className="input" name="afterImage" defaultValue={s.afterImage ?? ""} /></Field>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="enabled" defaultChecked={s.enabled} className="accent-brand-600" /> 启用
              </label>
              <div className="sm:text-right"><button className="btn-primary px-4 py-2 text-sm">保存</button></div>
            </form>
          </details>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">效果展示</h2>
        <div className="card divide-y divide-stone-100 dark:divide-stone-800">
          {showcases.map((sc) => (
            <div key={sc.id} className="flex items-center gap-3 p-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sc.afterImage} alt="" className="h-12 w-10 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <div className="font-medium">{sc.title}</div>
                <div className="text-xs text-stone-500">{sc.style.name}{sc.caption ? ` · ${sc.caption}` : ""}</div>
              </div>
              <form action={toggleShowcase}>
                <input type="hidden" name="id" value={sc.id} />
                <button className="btn-ghost px-3 py-1 text-xs">{sc.enabled ? "隐藏" : "显示"}</button>
              </form>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`space-y-1 text-sm ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-xs text-stone-500">{label}</span>
      {children}
    </label>
  );
}
