import Link from "next/link";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { config } from "@/lib/config";
import { INTENSITIES, STYLES, labelOf } from "@/lib/options";
import { AdminLogin, AdminLogout } from "@/components/AdminLogin";

export const dynamic = "force-dynamic";
export const metadata = { title: "管理后台 · FlexForge 肌塑", robots: { index: false } };

const PAGE_SIZE = 50;

const STATUS_LABEL: Record<string, string> = {
  QUEUED: "排队中",
  PROCESSING: "生成中",
  SUCCEEDED: "已完成",
  FAILED: "失败",
};

const STATUS_BADGE: Record<string, string> = {
  QUEUED: "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  PROCESSING: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  SUCCEEDED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  FAILED: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ page?: string; status?: string }> }) {
  if (!config.adminPassword) {
    return <p className="text-stone-500">后台未启用：请设置环境变量 ADMIN_PASSWORD。</p>;
  }
  if (!(await isAdmin())) return <AdminLogin />;

  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = ["QUEUED", "PROCESSING", "SUCCEEDED", "FAILED"].includes(sp.status ?? "")
    ? (sp.status as "QUEUED" | "PROCESSING" | "SUCCEEDED" | "FAILED")
    : undefined;
  const where = status ? { status } : {};

  const [jobs, total, users, grouped] = await Promise.all([
    prisma.job.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: { select: { email: true } } },
    }),
    prisma.job.count({ where }),
    prisma.user.count(),
    prisma.job.groupBy({ by: ["status"], _count: true }),
  ]);
  const counts = Object.fromEntries(grouped.map((g) => [g.status, g._count]));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">管理后台</h1>
        <div className="flex items-center gap-3">
          <Link href="/admin/styles" className="btn-ghost px-3 py-1.5 text-sm">风格管理</Link>
          <Link href="/admin/modes" className="btn-ghost px-3 py-1.5 text-sm">玩法与分类</Link>
          <Link href="/admin/settings" className="btn-ghost px-3 py-1.5 text-sm">站点设置</Link>
          <AdminLogout />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="用户" value={users} />
        {(["QUEUED", "PROCESSING", "SUCCEEDED", "FAILED"] as const).map((s) => (
          <Link key={s} href={status === s ? "/admin" : `/admin?status=${s}`}>
            <Stat label={STATUS_LABEL[s]} value={counts[s] ?? 0} active={status === s} />
          </Link>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs text-stone-500 dark:border-stone-800">
            <tr>
              <th className="p-3">时间</th>
              <th className="p-3">缩略图</th>
              <th className="p-3">用户</th>
              <th className="p-3">参数</th>
              <th className="p-3">服务</th>
              <th className="p-3">状态</th>
              <th className="p-3">耗时</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <tr key={j.id} className="border-b border-stone-100 align-top last:border-0 dark:border-stone-800/60">
                <td className="whitespace-nowrap p-3">{j.createdAt.toLocaleString("zh-CN")}</td>
                <td className="p-3">
                  <div className="flex gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <a href={`/api/jobs/${j.id}/image?kind=input`} target="_blank"><img src={`/api/jobs/${j.id}/image?kind=input`} alt="" className="h-14 w-14 rounded object-cover" /></a>
                    {j.outputKey && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <a href={`/api/jobs/${j.id}/image?kind=output`} target="_blank"><img src={`/api/jobs/${j.id}/image?kind=output`} alt="" className="h-14 w-14 rounded object-cover" /></a>
                    )}
                  </div>
                </td>
                <td className="p-3 text-xs">{j.user.email ?? <span className="text-stone-400">匿名 {j.userId.slice(-6)}</span>}</td>
                <td className="p-3 text-xs">
                  {labelOf(INTENSITIES, j.intensity)} / {labelOf(STYLES, j.style)}
                  {j.keepClothing ? " / 保留服装" : ""}
                </td>
                <td className="p-3 text-xs">{j.provider}</td>
                <td className="p-3 text-xs">
                  <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 font-medium ${STATUS_BADGE[j.status] ?? ""}`}>
                    {STATUS_LABEL[j.status] ?? j.status}
                  </span>
                  {j.error && <div className="max-w-xs text-red-600">{j.error}</div>}
                </td>
                <td className="p-3 text-xs">{j.durationMs ? `${(j.durationMs / 1000).toFixed(1)}s` : "-"}</td>
              </tr>
            ))}
            {jobs.length === 0 && (
              <tr><td colSpan={7} className="p-6 text-center text-stone-500">暂无任务</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-3 text-sm">
        {page > 1 && <Link className="btn-ghost" href={`/admin?page=${page - 1}${status ? `&status=${status}` : ""}`}>上一页</Link>}
        <span className="text-stone-500">第 {page} / {pages} 页，共 {total} 条</span>
        {page < pages && <Link className="btn-ghost" href={`/admin?page=${page + 1}${status ? `&status=${status}` : ""}`}>下一页</Link>}
      </div>
    </div>
  );
}

function Stat({ label, value, active }: { label: string; value: number; active?: boolean }) {
  return (
    <div className={`card p-4 ${active ? "ring-2 ring-brand-500" : ""}`}>
      <div className="text-xs text-stone-500">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
    </div>
  );
}
