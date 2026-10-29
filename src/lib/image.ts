import type { ImageOutputOptions, ImageTransform } from "@cloudflare/workers-types";
import { cfEnv } from "./cf";

/**
 * 图片处理（替代 sharp）：使用 Cloudflare Images binding（env.IMAGES）。
 * 本地 wrangler / next dev 使用低保真离线实现（只支持 width / height / rotate / format），
 * 线上为完整实现。
 */

export type ImageFormat = "png" | "jpeg" | "webp";

const MIME: Record<ImageFormat, string> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };

function toStream(buf: Uint8Array): ReadableStream<Uint8Array> {
  return new Blob([buf as BlobPart]).stream() as ReadableStream<Uint8Array>;
}

/** 读取图片格式与尺寸（binding 的 info() 不计费） */
export async function imageInfo(buf: Uint8Array) {
  const info = await cfEnv().IMAGES.info(toStream(buf));
  const format = String(info.format ?? "").replace(/^image\//, "").replace("jpg", "jpeg");
  const width = "width" in info ? Number(info.width) : 0;
  const height = "height" in info ? Number(info.height) : 0;
  return { format, width, height };
}

export interface TransformOpts {
  width?: number;
  height?: number;
  /** scale-down = 只缩小不放大且保持比例（等价 sharp 的 inside + withoutEnlargement） */
  fit?: "scale-down" | "contain" | "cover" | "crop" | "pad";
  rotate?: 0 | 90 | 180 | 270;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  sharpen?: number;
  /** 透明区域的底色（输出 JPEG 时使用） */
  background?: string;
}

export async function transformImage(
  buf: Uint8Array,
  opts: TransformOpts = {},
  format: ImageFormat = "png",
  quality?: number,
): Promise<Buffer> {
  const out = await cfEnv()
    .IMAGES.input(toStream(buf))
    .transform({ ...opts } as ImageTransform)
    .output({ format: MIME[format] as ImageOutputOptions["format"], ...(quality ? { quality } : {}) });
  return Buffer.from(await out.response().arrayBuffer());
}

/** 限制最长边（不放大），输出指定格式 */
export function fitInside(buf: Uint8Array, maxEdge: number, format: ImageFormat = "png", quality?: number) {
  return transformImage(buf, { width: maxEdge, height: maxEdge, fit: "scale-down", ...(format === "jpeg" ? { background: "#ffffff" } : {}) }, format, quality);
}

export { MIME as IMAGE_MIME };
