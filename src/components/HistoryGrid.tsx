"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { PublicJob } from "@/lib/jobs";
import { INTENSITIES, STYLES, labelOf } from "@/lib/options";
import { CompareSlider } from "./CompareSlider";

const STATUS: Record<string, string> = {
  QUEUED: "排队中",
  PROCESSING: "生成中",
  SUCCEEDED: "已完成",
  FAILED: "失败",
};

export function HistoryGrid() {
  const [jobs, setJobs] = useState<PublicJob[] | null>(null);

  async function load() {
    const res = await fetch("/api/jobs", { cache: "no-store" });
    setJobs((await res.json()).jobs);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!jobs?.some((j) => j.status === "QUEUED" || j.status === "PROCESSING")) return;
    const t = setTimeout(load, 2000);
    return () => clearTimeout(t);
  }, [jobs]);

  async function remove(id: string) {
    if (!confirm("确定删除这条记录吗？")) return;
    await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    setJobs((js) => js?.filter((j) => j.id !== id) ?? null);
  }

  if (!jobs) return <p className="text-stone-500">加载中…</p>;
  if (jobs.length === 0)
    return (
      <div className="card p-10 text-center text-stone-500">
        还没有作品。<Link href="/" className="text-brand-600 underline">去生成第一张</Link>
      </div>
    );

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {jobs.map((j) => (
        <article key={j.id} className="card overflow-hidden p-3">
          {j.status === "SUCCEEDED" && j.outputUrl ? (
            <CompareSlider before={j.inputUrl} after={j.outputUrl} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={j.inputUrl} alt="原图" className="w-full rounded-xl opacity-60" />
          )}
          <div className="mt-3 flex items-center justify-between text-sm">
            <div>
              <div className="font-medium">
                {labelOf(INTENSITIES, j.intensity)} · {j.presetSlug ? "灵感风格" : labelOf(STYLES, j.style)}
              </div>
              <div className="text-xs text-stone-500">
                {new Date(j.createdAt).toLocaleString("zh-CN")} · {STATUS[j.status] ?? j.status}
                {j.durationMs ? ` · ${(j.durationMs / 1000).toFixed(1)}s` : ""}
              </div>
              {j.model && <div className="text-xs text-brand-700 dark:text-brand-400" data-job-model={j.model}>模型：{j.modelLabel ?? j.model}</div>}
            </div>
            <div className="flex gap-2">
              {j.outputUrl && (
                <a className="btn-ghost px-3 py-1.5" href={`${j.outputUrl}&download=1`}>下载</a>
              )}
              <button className="btn-ghost px-3 py-1.5" onClick={() => remove(j.id)}>删除</button>
            </div>
          </div>
          {j.status === "FAILED" && j.error && <p className="mt-2 text-xs text-red-600">{j.error}</p>}
        </article>
      ))}
    </div>
  );
}
