"use client";

import { useCallback, useRef, useState } from "react";

/** 前后对比滑块：拖动分割线查看原图与生成结果。 */
export function CompareSlider({
  before,
  after,
  className = "",
}: {
  /** 为空时只展示效果图：不渲染原图、“原图/重塑后”标签与对比滑块 */
  before?: string | null;
  after: string;
  className?: string;
}) {
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const update = useCallback((clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  }, []);

  if (!before) {
    return (
      <div className={`relative overflow-hidden rounded-xl bg-stone-200 dark:bg-stone-800 ${className}`} data-no-before>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={after} alt="示例效果图" className="block h-auto w-full" draggable={false} />
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`relative select-none overflow-hidden rounded-xl bg-stone-200 dark:bg-stone-800 ${className}`}
      onPointerDown={(e) => {
        dragging.current = true;
        (e.target as Element).setPointerCapture?.(e.pointerId);
        update(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && update(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      style={{ touchAction: "pan-y" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={after} alt="生成结果" className="block h-auto w-full" draggable={false} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={before} alt="原图" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      </div>
      <span className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-black/55 px-2 py-0.5 text-xs text-white">
        原图
      </span>
      <span className="pointer-events-none absolute bottom-3 right-3 rounded-md bg-brand-600/90 px-2 py-0.5 text-xs text-white">
        重塑后
      </span>
      <div className="pointer-events-none absolute inset-y-0" style={{ left: `${pos}%` }}>
        <div className="absolute inset-y-0 -ml-px w-0.5 bg-white shadow" />
        <div className="absolute top-1/2 -ml-4 -mt-4 flex h-8 w-8 items-center justify-center rounded-full bg-white text-stone-700 shadow-lg">
          ⇆
        </div>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(pos)}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="对比位置"
        className="sr-only"
      />
    </div>
  );
}
