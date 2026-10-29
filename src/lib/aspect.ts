/**
 * 输出画幅。grok-imagine-image 实测支持（输出比例与请求一致）：
 * 1:1 3:4 4:3 2:3 3:2 4:5 5:4 9:16 16:9（另外 1:2 / 2:1 也可用，未开放）。
 * free = 跟随原图。
 */
export const ASPECT_RATIOS = ["free", "1:1", "3:4", "4:3", "2:3", "3:2", "4:5", "5:4", "9:16", "16:9"] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];

/** "3:4" → 0.75（宽/高）；free / 非法值返回 null */
export function parseAspect(a?: string | null): number | null {
  const m = /^(\d+):(\d+)$/.exec(a ?? "");
  if (!m) return null;
  const w = Number(m[1]);
  const h = Number(m[2]);
  return w > 0 && h > 0 ? w / h : null;
}

/** 构图朝向：square / vertical / horizontal */
export function orientation(a?: string | null): "square" | "vertical" | "horizontal" | null {
  const r = parseAspect(a);
  if (r === null) return null;
  return Math.abs(r - 1) < 0.01 ? "square" : r < 1 ? "vertical" : "horizontal";
}
