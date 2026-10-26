import Link from "next/link";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { config } from "@/lib/config";
import { AdminLogin } from "@/components/AdminLogin";
import { loadPlayModes } from "@/lib/presets";
import { createMode, createSub, moveMode, moveSub, toggleMode, toggleSub, updateMode, updateSub } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "玩法与分类 · FlexForge 肌塑", robots: { index: false } };

export default async function AdminModesPage() {
  if (!config.adminPassword) return <p className="text-stone-500">后台未启用：请设置环境变量 ADMIN_PASSWORD。</p>;
  if (!(await isAdmin())) return <AdminLogin />;

  const [modes, counts] = await Promise.all([
    loadPlayModes({ includeDisabled: true }),
    prisma.stylePreset.groupBy({ by: ["category"], _count: true }),
  ]);
  const countOf = new Map(counts.map((c) => [c.category, c._count]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-2xl font-bold">玩法与分类</h1>
        <Link href="/admin" className="text-sm text-brand-600 hover:underline">← 返回任务列表</Link>
        <Link href="/admin/styles" className="text-sm text-brand-600 hover:underline">风格管理</Link>
        <Link href="/admin/settings" className="text-sm text-brand-600 hover:underline">站点设置</Link>
      </div>
      <p className="text-sm text-stone-500">
        玩法是灵感广场顶部的一级标签，子分类是其下的筛选标签。停用玩法后，其下所有风格对所有人隐藏且不可生成；停用子分类只会在广场中隐藏。
      </p>

      {modes.map((m, i) => (
        <section key={m.id} className={`card space-y-4 p-4 ${m.enabled ? "" : "opacity-60"}`} data-admin-mode={m.id}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold">{m.name}</h2>
            <span className="text-xs text-stone-400">{m.id} · {m.kind}</span>
            <span className={`rounded-md px-2 py-0.5 text-xs ${m.enabled ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-stone-200 text-stone-600 dark:bg-stone-800"}`}>
              {m.enabled ? "已启用" : "已停用"}
            </span>
            <div className="ml-auto flex gap-1">
              <MoveButtons action={moveMode} id={m.id} first={i === 0} last={i === modes.length - 1} />
              <form action={toggleMode}>
                <input type="hidden" name="id" value={m.id} />
                <button className="btn-ghost px-3 py-1 text-xs">{m.enabled ? "停用" : "启用"}</button>
              </form>
            </div>
          </div>
          <form action={updateMode} className="grid gap-2 sm:grid-cols-6">
            <input type="hidden" name="id" value={m.id} />
            <input className="input sm:col-span-1" name="name" defaultValue={m.name} placeholder="名称" required maxLength={20} />
            <input className="input sm:col-span-1" name="nameEn" defaultValue={m.nameEn ?? ""} placeholder="英文名" maxLength={40} />
            <input className="input sm:col-span-2" name="description" defaultValue={m.description ?? ""} placeholder="简介" maxLength={120} />
            <select className="input" name="kind" defaultValue={m.kind}>
              <option value="body">body · 身材重塑</option>
              <option value="creative">creative · 模板驱动</option>
            </select>
            <div className="flex items-center gap-2">
              <input className="input w-20" name="order" type="number" defaultValue={m.order} title="排序" />
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="enabled" defaultChecked={m.enabled} />启用</label>
              <button className="btn-primary px-3 py-1.5 text-xs">保存</button>
            </div>
          </form>

          <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 dark:divide-stone-800 dark:border-stone-800">
            {m.subCategories.map((c, k) => (
              <div key={c.id} className={`flex flex-wrap items-center gap-2 p-2 ${c.enabled ? "" : "opacity-60"}`} data-admin-sub={c.id}>
                <form action={updateSub} className="flex flex-1 flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={c.id} />
                  <span className="w-24 truncate text-xs text-stone-400" title={c.id}>{c.id} · {countOf.get(c.id) ?? 0} 个</span>
                  <input className="input w-28" name="name" defaultValue={c.name} required maxLength={20} />
                  <input className="input w-32" name="nameEn" defaultValue={c.nameEn ?? ""} placeholder="英文名" maxLength={40} />
                  <input className="input min-w-40 flex-1" name="description" defaultValue={c.description ?? ""} placeholder="简介" maxLength={120} />
                  <select className="input w-32" name="modeId" defaultValue={c.modeId} title="所属玩法">
                    {modes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                  <input className="input w-20" name="order" type="number" defaultValue={c.order} title="排序" />
                  <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="enabled" defaultChecked={c.enabled} />启用</label>
                  <button className="btn-primary px-3 py-1.5 text-xs">保存</button>
                </form>
                <MoveButtons action={moveSub} id={c.id} first={k === 0} last={k === m.subCategories.length - 1} />
                <form action={toggleSub}>
                  <input type="hidden" name="id" value={c.id} />
                  <button className="btn-ghost px-3 py-1 text-xs">{c.enabled ? "停用" : "启用"}</button>
                </form>
              </div>
            ))}
            <form action={createSub} className="flex flex-wrap items-center gap-2 bg-stone-50 p-2 dark:bg-stone-900">
              <input type="hidden" name="modeId" value={m.id} />
              <span className="text-xs text-stone-500">新增子分类</span>
              <input className="input w-28" name="id" placeholder="id（英文）" required />
              <input className="input w-28" name="name" placeholder="名称" required maxLength={20} />
              <input className="input w-32" name="nameEn" placeholder="英文名" maxLength={40} />
              <input className="input min-w-40 flex-1" name="description" placeholder="简介" maxLength={120} />
              <input className="input w-20" name="order" type="number" defaultValue={(m.subCategories.length + 1) * 10} />
              <button className="btn-ghost px-3 py-1.5 text-xs">添加</button>
            </form>
          </div>
        </section>
      ))}

      <form action={createMode} className="card flex flex-wrap items-center gap-2 p-4">
        <span className="text-sm font-semibold">新增玩法</span>
        <input className="input w-28" name="id" placeholder="id（英文）" required />
        <input className="input w-28" name="name" placeholder="名称" required maxLength={20} />
        <input className="input w-32" name="nameEn" placeholder="英文名" maxLength={40} />
        <input className="input min-w-40 flex-1" name="description" placeholder="简介" maxLength={120} />
        <select className="input w-36" name="kind" defaultValue="creative">
          <option value="body">body · 身材重塑</option>
          <option value="creative">creative · 模板驱动</option>
        </select>
        <input className="input w-20" name="order" type="number" defaultValue={(modes.length + 1) * 10} />
        <button className="btn-primary px-3 py-1.5 text-xs">添加</button>
      </form>
    </div>
  );
}

function MoveButtons({ action, id, first, last }: { action: (fd: FormData) => Promise<void>; id: string; first: boolean; last: boolean }) {
  return (
    <>
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="dir" value="up" />
        <button className="btn-ghost px-2 py-1 text-xs" disabled={first} aria-label="上移">↑</button>
      </form>
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="dir" value="down" />
        <button className="btn-ghost px-2 py-1 text-xs" disabled={last} aria-label="下移">↓</button>
      </form>
    </>
  );
}
