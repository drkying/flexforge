import sharp from "sharp";
import type { EditInput, ImageEditProvider } from "./types";

type ImagesResponse = {
  data?: { b64_json?: string; url?: string; mime_type?: string }[];
  error?: { message?: string } | string;
  message?: string;
};

/** 根据文件头识别图片类型（网关返回的 b64 不一定是 PNG） */
function sniffMime(buf: Buffer, fallback = "image/png") {
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return fallback;
}

function errText(json: ImagesResponse, fallback: string) {
  const e = typeof json.error === "string" ? json.error : json.error?.message;
  const m = typeof json.message === "string" ? json.message : "";
  return [e, m].filter(Boolean).join("：").slice(0, 300) || fallback;
}

/**
 * xAI Grok Imagine 图像编辑（POST {XAI_BASE_URL}/images/edits，JSON 请求体，
 * 输入图片以 data URI 传入 image.url）。也可指向提供相同接口的第三方 / 自建网关。
 */
export class XAIProvider implements ImageEditProvider {
  readonly name = "xai";
  private apiKey = process.env.XAI_API_KEY || "";
  private baseUrl = (process.env.XAI_BASE_URL || "https://api.x.ai/v1").replace(/\/+$/, "");
  private model = process.env.XAI_IMAGE_MODEL || "grok-imagine-image";
  private responseFormat = process.env.XAI_RESPONSE_FORMAT ?? "b64_json";
  /** 发送前把输入图压缩为 JPEG 并限制最长边（2048px 约 0.5MB；xAI 接口请求体上限约 10MB） */
  private maxEdge = Number(process.env.XAI_INPUT_MAX_EDGE || 2048);
  /** 输出分辨率：1k / 2k，留空则不传（由接口决定，通常为 1k） */
  private resolution = process.env.XAI_RESOLUTION ?? "2k";

  constructor() {
    if (!this.apiKey) throw new Error("AI_PROVIDER=xai 需要设置 XAI_API_KEY");
  }

  async edit({ image, prompt, aspectRatio, quality }: EditInput) {
    const timeoutMs = Number(process.env.AI_TIMEOUT_MS ?? 240_000);
    const input = await sharp(image)
      .resize({ width: this.maxEdge, height: this.maxEdge, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer();
    const body: Record<string, unknown> = {
      model: this.model,
      prompt,
      image: { url: `data:image/jpeg;base64,${input.toString("base64")}`, type: "image_url" },
      n: 1,
    };
    if (this.responseFormat) body.response_format = this.responseFormat;
    const resolution = quality === "hd" ? "2k" : this.resolution;
    if (resolution) body.resolution = resolution;
    if (aspectRatio && aspectRatio !== "free") body.aspect_ratio = aspectRatio;

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/images/edits`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          "User-Agent": "FlexForge/1.0",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) {
        throw new Error(`Grok Imagine 生成超时（超过 ${Math.round(timeoutMs / 1000)} 秒）`);
      }
      throw new Error(`无法连接 Grok Imagine 服务（${this.baseUrl}）：${e instanceof Error ? e.message : e}`);
    }

    const text = await res.text();
    let json: ImagesResponse = {};
    try {
      json = JSON.parse(text);
    } catch {
      /* 非 JSON 响应 */
    }
    const isJson = text.trimStart().startsWith("{");
    if (res.ok && !isJson) {
      const hint = /缓冲区|client_body|WAF|too large|413/i.test(text)
        ? "请求体过大被网关 / WAF 拦截，可调小 XAI_INPUT_MAX_EDGE 或放宽网关的请求体限制"
        : "请检查 XAI_BASE_URL 是否正确（需包含 /v1）";
      throw new Error(`Grok Imagine 网关返回了非 JSON 响应：${hint}`);
    }
    if (!res.ok) {
      const detail = errText(json, text.slice(0, 200) || "未知错误");
      if (res.status === 401 || res.status === 403) throw new Error(`Grok Imagine 鉴权失败 (${res.status})：请检查 XAI_API_KEY。${detail}`);
      if (res.status === 429) throw new Error(`Grok Imagine 请求过于频繁或额度不足 (429)：${detail}`);
      if (res.status === 400 && /moderat|policy|safety|content/i.test(detail)) throw new Error(`图片或提示词未通过内容审核：${detail}`);
      throw new Error(`Grok Imagine 请求失败 (${res.status})：${detail}`);
    }

    const item = json.data?.[0];
    if (item?.b64_json) {
      const buf = Buffer.from(item.b64_json.replace(/^data:[^;]+;base64,/, ""), "base64");
      return { image: buf, mime: sniffMime(buf, item.mime_type || "image/png") };
    }
    if (item?.url) {
      if (item.url.startsWith("data:")) {
        const [meta, b64] = item.url.split(",", 2);
        const buf = Buffer.from(b64, "base64");
        return { image: buf, mime: sniffMime(buf, meta.slice(5).split(";")[0] || "image/png") };
      }
      const img = await fetch(item.url, { signal: AbortSignal.timeout(60_000) });
      if (!img.ok) throw new Error(`下载 Grok Imagine 结果失败 (${img.status})`);
      return { image: Buffer.from(await img.arrayBuffer()), mime: img.headers.get("content-type") || "image/png" };
    }
    throw new Error("Grok Imagine 未返回图片（可能被内容审核拦截）");
  }
}
