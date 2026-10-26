"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { INTENSITIES, STYLES, type Intensity, type Style } from "@/lib/options";
import type { PublicJob } from "@/lib/jobs";
import { CompareSlider } from "./CompareSlider";

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

export type StudioPreset = {
  slug: string;
  name: string;
  categoryLabel: string;
  description: string;
  intensity: string;
  afterImage: string | null;
  mode?: string;
  aspectRatio?: string;
  uploadHint?: string | null;
  adminOnly?: boolean;
};

export function Studio({
  maxUploadMb,
  provider,
  initialPreset = null,
}: {
  maxUploadMb: number;
  provider: string;
  initialPreset?: StudioPreset | null;
}) {
  const [preset, setPreset] = useState<StudioPreset | null>(initialPreset);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [intensity, setIntensity] = useState<Intensity>(
    (INTENSITIES.find((i) => i.id === initialPreset?.intensity)?.id ?? "medium") as Intensity,
  );
  const [style, setStyle] = useState<Style>("natural");
  const [keepClothing, setKeepClothing] = useState(true);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [job, setJob] = useState<PublicJob | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  // 轮询任务状态
  useEffect(() => {
    if (!job || job.status === "SUCCEEDED" || job.status === "FAILED") return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/jobs/${job.id}`, { cache: "no-store" });
      if (res.ok) setJob((await res.json()).job);
    }, 1500);
    return () => clearInterval(t);
  }, [job]);

  function pick(f: File | undefined | null) {
    setError(null);
    setJob(null);
    if (!f) return;
    if (!ACCEPT.includes(f.type)) return setError("仅支持 JPG / PNG / WebP 图片");
    if (f.size > maxUploadMb * 1024 * 1024) return setError(`图片不能超过 ${maxUploadMb}MB`);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function generate() {
    if (!file) return setError("请先选择一张照片");
    if (!consent) return setError("请先勾选照片授权声明");
    setSubmitting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("intensity", intensity);
      fd.append("style", style);
      fd.append("keepClothing", String(keepClothing));
      fd.append("consent", "true");
      if (preset) fd.append("preset", preset.slug);
      const res = await fetch("/api/jobs", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "提交失败，请稍后再试");
      setJob(data.job);
    } catch (e) {
      setError(e instanceof Error ? e.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  }

  const isScene = preset?.mode === "scene";
  const busy = submitting || job?.status === "QUEUED" || job?.status === "PROCESSING";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* 左侧：上传与参数 */}
      <section className="card space-y-6 p-5">
        <div>
          <h2 className="mb-3 text-sm font-semibold text-stone-500">① 上传照片</h2>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-center transition ${
              dragOver
                ? "border-brand-500 bg-brand-50 dark:bg-brand-600/10"
                : "border-stone-300 hover:border-brand-400 dark:border-stone-700"
            }`}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="已选择的照片" className="max-h-64 rounded-lg object-contain" />
            ) : (
              <div className="py-8">
                <div className="text-3xl">📷</div>
                <p className="mt-2 font-medium">点击或拖拽照片到这里</p>
                <p className="mt-1 text-xs text-stone-500">
                  JPG / PNG / WebP，最大 {maxUploadMb}MB。正面、全身或半身、光线充足效果最好
                </p>
              </div>
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT.join(",")}
            className="hidden"
            onChange={(e) => pick(e.target.files?.[0])}
          />
          {file && (
            <p className="mt-2 truncate text-xs text-stone-500">
              {file.name} · {(file.size / 1024 / 1024).toFixed(2)}MB
            </p>
          )}
        </div>

        {!isScene && (
        <div>
          <h2 className="mb-3 text-sm font-semibold text-stone-500">② 肌肉强度</h2>
          <div className="grid grid-cols-2 gap-2">
            {INTENSITIES.map((it) => (
              <Choice key={it.id} active={intensity === it.id} onClick={() => setIntensity(it.id)} title={it.label} desc={it.desc} />
            ))}
          </div>
        </div>
        )}

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-stone-500">{isScene ? "② 场景模板" : "③ 体型风格"}</h2>
            <Link href="/inspiration" className="text-xs text-brand-600 hover:underline">去灵感广场挑选 →</Link>
          </div>
          {preset ? (
            <div className="flex items-center gap-3 rounded-xl border border-brand-500 bg-brand-50 p-3 dark:bg-brand-600/10" data-testid="selected-preset">
              {preset.afterImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preset.afterImage} alt="" className="h-16 w-14 shrink-0 rounded-lg object-cover" />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs text-brand-700 dark:text-brand-400">
                  已套用灵感风格 · {preset.categoryLabel}
                  {preset.adminOnly && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">🔒 仅管理员可见</span>}
                </div>
                <div className="font-semibold">{preset.name}</div>
                {isScene && (
                  <div className="text-xs text-stone-500">
                    建议上传{preset.uploadHint ?? "半身照"} · 输出画幅 {preset.aspectRatio && preset.aspectRatio !== "free" ? preset.aspectRatio : "跟随原图"} · 保留你的脸，换装换场景
                  </div>
                )}
                <p className="line-clamp-2 text-xs text-stone-500">{preset.description}</p>
              </div>
              <button type="button" className="btn-ghost shrink-0 px-3 py-1.5 text-xs" onClick={() => setPreset(null)}>
                取消
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {STYLES.map((s) => (
                <Choice key={s.id} active={style === s.id} onClick={() => setStyle(s.id)} title={s.label} desc={s.desc} />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2 text-sm">
          {!isScene && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={keepClothing} onChange={(e) => setKeepClothing(e.target.checked)} className="accent-brand-600" />
            保留原有服装
          </label>
          )}
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-brand-600" />
            <span>我确认照片中是本人，或已获得照片中人物的同意，且其已年满 18 周岁。</span>
          </label>
        </div>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}

        <button className="btn-primary w-full" onClick={generate} disabled={busy || !file || !consent}>
          {busy ? <Spinner /> : "💪"} {busy ? "正在重塑…" : "开始生成"}
        </button>
        {!busy && (!file || !consent) && (
          <p className="-mt-3 text-center text-xs text-stone-500" aria-live="polite">
            {!file && !consent ? "请先上传照片并勾选授权声明" : !file ? "请先上传一张照片" : "请勾选上方的照片授权声明"}
          </p>
        )}
        {provider === "mock" && (
          <p className="text-xs text-stone-500">
            当前为演示模式（mock），只会做简单调色并加角标。配置 AI_PROVIDER 与对应 API Key 后即可真实生成。
          </p>
        )}
      </section>

      {/* 右侧：结果 */}
      <section className="card flex min-h-[420px] flex-col p-5">
        <h2 className="mb-3 text-sm font-semibold text-stone-500">④ 对比与下载</h2>
        {!job && (
          <div className="flex flex-1 flex-col items-center justify-center text-center text-stone-500">
            <div className="text-5xl">🏋️</div>
            <p className="mt-3">生成结果会出现在这里</p>
            <p className="mt-1 text-xs">拖动中间的分割线，对比重塑前后的变化</p>
          </div>
        )}
        {job && (job.status === "QUEUED" || job.status === "PROCESSING") && (
          <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={job.inputUrl} alt="原图" className="max-h-[560px] w-auto opacity-40 blur-[2px]" />
            <div className="absolute flex flex-col items-center gap-3">
              <Spinner big />
              <p className="font-medium">{job.status === "QUEUED" ? "排队中…" : "AI 正在重塑身材…"}</p>
              <p className="text-xs text-stone-500">通常需要 10–60 秒，请不要关闭页面</p>
            </div>
          </div>
        )}
        {job?.status === "FAILED" && (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="text-lg font-semibold text-red-600">生成失败</p>
            <p className="mt-2 max-w-md text-sm text-stone-500">{job.error}</p>
            <button className="btn-ghost mt-4" onClick={generate}>重试</button>
          </div>
        )}
        {job?.status === "SUCCEEDED" && job.outputUrl && (
          <div className="space-y-4">
            <CompareSlider before={job.inputUrl} after={job.outputUrl} className="mx-auto max-w-full" />
            <div className="flex flex-wrap gap-2">
              <a className="btn-primary" href={`${job.outputUrl}&download=1`}>下载结果图</a>
              <a className="btn-ghost" href={`${job.inputUrl}&download=1`}>下载原图</a>
              <Link className="btn-ghost" href="/history">查看全部作品</Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Choice({ active, onClick, title, desc }: { active: boolean; onClick: () => void; title: string; desc: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-xl border p-3 text-left transition ${
        active
          ? "border-brand-500 bg-brand-50 ring-2 ring-brand-500/30 dark:bg-brand-600/10"
          : "border-stone-200 hover:border-stone-400 dark:border-stone-700 dark:hover:border-stone-500"
      }`}
    >
      <div className="text-sm font-semibold">{title}</div>
      <div className="mt-0.5 text-xs text-stone-500">{desc}</div>
    </button>
  );
}

function Spinner({ big = false }: { big?: boolean }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${big ? "h-8 w-8 text-brand-600" : "h-4 w-4"}`}
      aria-hidden
    />
  );
}
