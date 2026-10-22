import type { EditInput, ImageEditProvider } from "./types";

type ImagesResponse = {
  data?: { b64_json?: string; url?: string; mime_type?: string }[];
  error?: { message?: string } | string;
  message?: string;
};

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

  constructor() {
    if (!this.apiKey) throw new Error("AI_PROVIDER=xai 需要设置 XAI_API_KEY");
  }

  async edit({ image, prompt }: EditInput) {
    const timeoutMs = Number(process.env.AI_TIMEOUT_MS ?? 240_000);
    const body: Record<string, unknown> = {
      model: this.model,
      prompt,
      image: { url: `data:image/png;base64,${image.toString("base64")}`, type: "image_url" },
      n: 1,
    };
    if (this.responseFormat) body.response_format = this.responseFormat;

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
    if (!res.ok) {
      const detail = errText(json, text.slice(0, 200) || "未知错误");
      if (res.status === 401 || res.status === 403) throw new Error(`Grok Imagine 鉴权失败 (${res.status})：请检查 XAI_API_KEY。${detail}`);
      if (res.status === 429) throw new Error(`Grok Imagine 请求过于频繁或额度不足 (429)：${detail}`);
      if (res.status === 400 && /moderat|policy|safety|content/i.test(detail)) throw new Error(`图片或提示词未通过内容审核：${detail}`);
      throw new Error(`Grok Imagine 请求失败 (${res.status})：${detail}`);
    }

    const item = json.data?.[0];
    if (item?.b64_json) {
      const b64 = item.b64_json.replace(/^data:[^;]+;base64,/, "");
      return { image: Buffer.from(b64, "base64"), mime: item.mime_type || "image/png" };
    }
    if (item?.url) {
      if (item.url.startsWith("data:")) {
        const [meta, b64] = item.url.split(",", 2);
        return { image: Buffer.from(b64, "base64"), mime: meta.slice(5).split(";")[0] || "image/png" };
      }
      const img = await fetch(item.url, { signal: AbortSignal.timeout(60_000) });
      if (!img.ok) throw new Error(`下载 Grok Imagine 结果失败 (${img.status})`);
      return { image: Buffer.from(await img.arrayBuffer()), mime: img.headers.get("content-type") || "image/png" };
    }
    throw new Error("Grok Imagine 未返回图片（可能被内容审核拦截）");
  }
}
