"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { INTENSITIES, STYLES, type Intensity, type Style } from "@/lib/options";
import type { PublicJob } from "@/lib/jobs";
import type { PublicSettings } from "@/lib/settings";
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
  /** 所属玩法名称（用于标题） */
  modeLabel?: string | null;
};

export type StudioModel = { id: string; label: string; kind: string; note?: string };

export function Studio({
  models = [],
  defaultModel = "",
  settings,
  provider,
  initialPreset = null,
  loggedIn = false,
  isAdmin = false,
}: {
  settings: PublicSettings;
  provider: string;
  initialPreset?: StudioPreset | null;
  loggedIn?: boolean;
  isAdmin?: boolean;
  /** 仅管理员会话由服务端传入；普通用户拿到的永远是空数组 */
  models?: StudioModel[];
  defaultModel?: string;
}) {
  const maxUploadMb = settings.maxUploadMb;
  const [credits, setCredits] = useState<number | null>(null);
  const [quality, setQuality] = useState<"standard" | "hd">("standard");
  const [preset, setPreset] = useState<StudioPreset | null>(initialPreset);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [intensity, setIntensity] = useState<Intensity>(
    (INTENSITIES.find((i) => i.id === initialPreset?.intensity)?.id ?? settings.defaultIntensity) as Intensity,
  );
  const [style, setStyle] = useState<Style>("natural");
  const [keepClothing, setKeepClothing] = useState(true);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<PublicJob[]>([]);
  const job: PublicJob | null = jobs[0] ?? null;
  const multi = jobs.length > 1;
  const [picked, setPicked] = useState<string[]>(defaultModel ? [defaultModel] : []);
  const showModels = isAdmin && models.length > 0;
  function setJob(j: PublicJob | null) {
    setJobs(j ? [j] : []);
  }
  const [submitting, setSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  // 积分余额（仅在开启积分消耗时显示）
  const cost = settings.creditCostPerGeneration * (quality === "hd" ? settings.hdCostMultiplier : 1);
  const jobDone = jobs.length > 0 && jobs.every((j) => j.status === "SUCCEEDED" || j.status === "FAILED");
  useEffect(() => {
    if (settings.creditCostPerGeneration <= 0) return;
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCredits(d.user?.credits ?? 0))
      .catch(() => {});
  }, [settings.creditCostPerGeneration, jobDone, job?.id]);

  // 轮询任务状态
  const pending = jobs.filter((j) => j.status === "QUEUED" || j.status === "PROCESSING").map((j) => j.id).join(",");
  useEffect(() => {
    if (!pending) return;
    const ids = pending.split(",");
    const t = setInterval(async () => {
      const updated = await Promise.all(
        ids.map((id) => fetch(`/api/jobs/${id}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d?.job as PublicJob | undefined).catch(() => undefined)),
      );
      setJobs((cur) => cur.map((j) => updated.find((u) => u?.id === j.id) ?? j));
    }, 1500);
    return () => clearInterval(t);
  }, [pending]);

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
      if (settings.qualityTierEnabled) fd.append("quality", quality);
      if (preset) fd.append("preset", preset.slug);
      if (showModels) {
        if (picked.length === 0) throw new Error("请至少选择一个模型");
        for (const m of picked) fd.append("models", m);
      }
      const res = await fetch("/api/jobs", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "提交失败，请稍后再试");
      setJobs(data.jobs ?? [data.job]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  }

  // 非 body 的模板（场景 / 创意）不显示肌肉强度、体型风格与保留服装选项
  const isScene = !!preset && preset.mode !== "body";
  const needLogin = !settings.guestMode && !loggedIn && !isAdmin;
  const busy = submitting || !!pending;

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
            <h2 className="text-sm font-semibold text-stone-500">{isScene ? `② ${preset?.mode === "creative" ? "创意玩法" : "场景模板"}` : "③ 体型风格"}</h2>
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
                  已套用{preset.modeLabel ? ` · ${preset.modeLabel}` : "灵感风格"} · {preset.categoryLabel}
                  {preset.adminOnly && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">🔒 仅管理员可见</span>}
                </div>
                <div className="font-semibold">{preset.name}</div>
                {isScene && (
                  <div className="text-xs text-stone-500">
                    建议上传{preset.uploadHint ?? "半身照"} · 输出画幅 {preset.aspectRatio && preset.aspectRatio !== "free" ? preset.aspectRatio : "跟随原图"} · {preset.mode === "creative" ? "保留你的五官特征" : "保留你的脸，换装换场景"}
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

        {showModels && (
          <div data-testid="model-picker">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-stone-500">生成模型 <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-normal text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">🔒 仅管理员</span></h2>
              <span className="text-xs text-stone-500">可多选，同时生成并对比（已选 {picked.length}）</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {models.map((m) => {
                const on = picked.includes(m.id);
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-left text-sm transition ${
                      on ? "border-brand-500 bg-brand-50 dark:bg-brand-600/10" : "border-stone-200 hover:border-stone-400 dark:border-stone-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 accent-brand-600"
                      checked={on}
                      data-model={m.id}
                      onChange={(e) => setPicked((cur) => (e.target.checked ? [...cur, m.id] : cur.filter((x) => x !== m.id)))}
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{m.label}</span>
                      {m.id === defaultModel && <span className="text-xs text-brand-600">当前生产模型</span>}
                      {m.note && <span className="block text-xs text-stone-500">{m.note}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {settings.qualityTierEnabled && (
          <div>
            <h2 className="mb-3 text-sm font-semibold text-stone-500">画质</h2>
            <div className="grid grid-cols-2 gap-2" data-testid="quality">
              <Choice active={quality === "standard"} onClick={() => setQuality("standard")} title="标准" desc="速度更快" />
              <Choice
                active={quality === "hd"}
                onClick={() => setQuality("hd")}
                title="高清"
                desc={settings.creditCostPerGeneration > 0 ? `细节更丰富，消耗 ×${settings.hdCostMultiplier} 积分` : "细节更丰富，耗时更长"}
              />
            </div>
          </div>
        )}

        {settings.creditCostPerGeneration > 0 && (
          <div className="flex items-center justify-between rounded-lg bg-stone-100 px-3 py-2 text-sm dark:bg-stone-800" data-testid="credits">
            <span>
              剩余积分 <b>{credits ?? "…"}</b> · 本次消耗 {cost}
              {!loggedIn && settings.registrationBonusCredits > 0 && (
                <Link href="/login" className="ml-2 text-brand-600 hover:underline">注册送 {settings.registrationBonusCredits} 积分</Link>
              )}
            </span>
            {settings.paymentEnabled && (
              <button type="button" className="btn-ghost px-3 py-1 text-xs" disabled title="支付功能即将上线">充值（即将上线）</button>
            )}
          </div>
        )}

        {needLogin && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            当前站点需要登录后才能生成，<Link href="/login" className="font-medium underline">去登录 / 注册</Link>
          </p>
        )}

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}

        <button className="btn-primary w-full" onClick={generate} disabled={busy || !file || !consent || needLogin}>
          {busy ? <Spinner /> : "💪"} {busy ? (isScene ? "正在生成…" : "正在重塑…") : "开始生成"}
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
        {multi && (
          <div className="space-y-4" data-testid="multi-results">
            <p className="text-xs text-stone-500">
              {jobs.length} 个模型并行生成，各自独立成功 / 失败。拖动分割线对比每个模型的效果。
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {jobs.map((j) => (
                <div key={j.id} className="rounded-xl border border-stone-200 p-2 dark:border-stone-700" data-job-model={j.model ?? ""} data-job-status={j.status}>
                  <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-semibold">{j.modelLabel ?? j.model ?? "默认模型"}</span>
                    <span className="shrink-0 text-xs text-stone-500">
                      {j.status === "SUCCEEDED" ? `✅ ${((j.durationMs ?? 0) / 1000).toFixed(1)}s` : j.status === "FAILED" ? `❌ ${j.durationMs ? ((j.durationMs) / 1000).toFixed(1) + "s" : "失败"}` : j.status === "QUEUED" ? "排队中…" : "生成中…"}
                    </span>
                  </div>
                  {j.status === "SUCCEEDED" && j.outputUrl ? (
                    <>
                      <CompareSlider before={j.inputUrl} after={j.outputUrl} />
                      <a className="btn-ghost mt-2 inline-flex px-3 py-1 text-xs" href={`${j.outputUrl}&download=1`}>下载</a>
                    </>
                  ) : j.status === "FAILED" ? (
                    <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">{j.error ?? "生成失败"}</p>
                  ) : (
                    <div className="relative flex min-h-[200px] items-center justify-center overflow-hidden rounded-lg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={j.inputUrl} alt="原图" className="max-h-64 w-auto opacity-40 blur-[2px]" />
                      <div className="absolute"><Spinner big /></div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Link className="btn-ghost" href="/history">查看全部作品</Link>
            </div>
          </div>
        )}
        {!job && (
          <div className="flex flex-1 flex-col items-center justify-center text-center text-stone-500">
            <div className="text-5xl">🏋️</div>
            <p className="mt-3">生成结果会出现在这里</p>
            <p className="mt-1 text-xs">拖动中间的分割线，对比重塑前后的变化</p>
          </div>
        )}
        {!multi && job && (job.status === "QUEUED" || job.status === "PROCESSING") && (
          <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={job.inputUrl} alt="原图" className="max-h-[560px] w-auto opacity-40 blur-[2px]" />
            <div className="absolute flex flex-col items-center gap-3">
              <Spinner big />
              <p className="font-medium">{job.status === "QUEUED" ? "排队中…" : isScene ? "AI 正在生成…" : "AI 正在重塑身材…"}</p>
              <p className="text-xs text-stone-500">通常需要 10–60 秒，请不要关闭页面</p>
              {settings.promo && <PromoCard promo={settings.promo} />}
            </div>
          </div>
        )}
        {!multi && job?.status === "FAILED" && (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="text-lg font-semibold text-red-600">生成失败</p>
            <p className="mt-2 max-w-md text-sm text-stone-500">{job.error}</p>
            <button className="btn-ghost mt-4" onClick={generate}>重试</button>
          </div>
        )}
        {!multi && job?.status === "SUCCEEDED" && job.outputUrl && (
          <div className="space-y-4">
            {showModels && job.modelLabel && <p className="text-xs text-stone-500" data-testid="result-model">模型：{job.modelLabel} · 耗时 {((job.durationMs ?? 0) / 1000).toFixed(1)}s</p>}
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

function PromoCard({ promo }: { promo: NonNullable<PublicSettings["promo"]> }) {
  return (
    <div className="mt-3 flex max-w-sm items-center gap-3 rounded-xl border border-stone-200 bg-white/95 p-3 text-left shadow-lg dark:border-stone-700 dark:bg-stone-900/95" data-testid="promo-card">
      {promo.qrUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={promo.qrUrl} alt="二维码" className="h-20 w-20 shrink-0 rounded-lg object-contain" />
      )}
      <div className="min-w-0 flex-1">
        {promo.title && <div className="font-semibold">{promo.title}</div>}
        {promo.description && <p className="mt-0.5 text-xs text-stone-500">{promo.description}</p>}
        {promo.buttonText && promo.buttonUrl && (
          <a href={promo.buttonUrl} target="_blank" rel="noopener noreferrer" className="btn-primary mt-2 inline-flex px-3 py-1 text-xs">
            {promo.buttonText}
          </a>
        )}
      </div>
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
