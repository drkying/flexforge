import sharp from "sharp";
import type { EditInput, ImageEditProvider } from "./types";

/** 根据文件头识别图片类型 */
function sniffMime(buf: Buffer, fallback = "image/png") {
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return fallback;
}

/**
 * OpenAI Images Edit 接口（POST {OPENAI_BASE_URL}/images/edits，multipart）。
 * 默认模型 gpt-image-2：实测在自拍等场景下构图、人脸、服装保持最好（见 README“模型对比”）。
 * 也兼容提供相同接口的第三方 / 自建网关。
 */
export class OpenAIProvider implements ImageEditProvider {
  readonly name = "openai";
  private apiKey = process.env.OPENAI_API_KEY || "";
  private baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  private model = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
  /** 以下参数并非所有模型 / 网关都支持，留空则不发送 */
  private quality = process.env.OPENAI_IMAGE_QUALITY || "";
  private fidelity = process.env.OPENAI_INPUT_FIDELITY || "";
  private size = process.env.OPENAI_IMAGE_SIZE ?? "auto";
  /** 发送前把输入图压缩为 JPEG 并限制最长边（像素） */
  private maxEdge = Number(process.env.OPENAI_INPUT_MAX_EDGE || 1536);

  constructor() {
    if (!this.apiKey) throw new Error("AI_PROVIDER=openai 需要设置 OPENAI_API_KEY");
  }

  /** gpt-image 系列支持的尺寸：1024x1024 / 1024x1536 / 1536x1024 / auto */
  private sizeFor(ar?: string | null) {
    if (ar === "1:1") return "1024x1024";
    if (ar === "3:4") return "1024x1536";
    if (ar === "4:3") return "1536x1024";
    return this.size;
  }

  async edit({ image, prompt, aspectRatio, quality }: EditInput) {
    const timeoutMs = Number(process.env.AI_TIMEOUT_MS ?? 240_000);
    const input = await sharp(image)
      .resize({ width: this.maxEdge, height: this.maxEdge, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer();

    const form = new FormData();
    form.append("model", this.model);
    form.append("prompt", prompt);
    form.append("image", new Blob([new Uint8Array(input)], { type: "image/jpeg" }), "input.jpg");
    form.append("n", "1");
    const size = this.sizeFor(aspectRatio);
    if (size) form.append("size", size);
    const q = quality === "hd" ? process.env.OPENAI_HD_QUALITY || "high" : this.quality;
    if (q) form.append("quality", q);
    if (this.fidelity) form.append("input_fidelity", this.fidelity);

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/images/edits`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "User-Agent": "FlexForge/1.0" },
        body: form,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) {
        throw new Error(`图像编辑超时（超过 ${Math.round(timeoutMs / 1000)} 秒）`);
      }
      throw new Error(`无法连接图像编辑服务（${this.baseUrl}）：${e instanceof Error ? e.message : e}`);
    }

    const text = await res.text();
    if (res.status === 524 || res.status === 504) {
      throw new Error(`图像编辑服务网关超时 (${res.status})：上游生成耗时过长，请稍后重试`);
    }
    if (!text.trimStart().startsWith("{")) {
      throw new Error(`图像编辑服务返回了非 JSON 响应 (${res.status})：请检查 OPENAI_BASE_URL（需包含 /v1）或网关请求体大小限制`);
    }
    const json = JSON.parse(text) as {
      data?: { b64_json?: string; url?: string }[];
      error?: { message?: string } | string;
      message?: string;
    };
    if (!res.ok) {
      const detail = (typeof json.error === "string" ? json.error : json.error?.message) || json.message || "未知错误";
      if (res.status === 401 || res.status === 403) throw new Error(`图像编辑鉴权失败 (${res.status})：请检查 OPENAI_API_KEY。${detail}`);
      if (res.status === 429) throw new Error(`请求过于频繁或额度不足 (429)：${detail}`);
      if (/moderat|policy|safety/i.test(detail)) throw new Error(`图片或提示词未通过内容审核：${detail}`);
      throw new Error(`图像编辑请求失败 (${res.status})：${detail}`);
    }

    const item = json.data?.[0];
    if (item?.b64_json) {
      const buf = Buffer.from(item.b64_json.replace(/^data:[^;]+;base64,/, ""), "base64");
      return { image: buf, mime: sniffMime(buf) };
    }
    if (item?.url) {
      const img = await fetch(item.url, { signal: AbortSignal.timeout(60_000) });
      if (!img.ok) throw new Error(`下载生成结果失败 (${img.status})`);
      const buf = Buffer.from(await img.arrayBuffer());
      return { image: buf, mime: sniffMime(buf, img.headers.get("content-type") || "image/png") };
    }
    throw new Error("图像编辑服务未返回图片（可能被内容审核拦截）");
  }
}
