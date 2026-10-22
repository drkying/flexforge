import type { EditInput, ImageEditProvider } from "./types";

/** OpenAI Images Edit 接口（默认 gpt-image-1），也兼容提供相同接口的第三方网关。 */
export class OpenAIProvider implements ImageEditProvider {
  readonly name = "openai";
  private apiKey = process.env.OPENAI_API_KEY || "";
  private baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  private model = process.env.OPENAI_IMAGE_MODEL || "gpt-image-1";
  private quality = process.env.OPENAI_IMAGE_QUALITY || "high";
  private fidelity = process.env.OPENAI_INPUT_FIDELITY || "";

  constructor() {
    if (!this.apiKey) throw new Error("AI_PROVIDER=openai 需要设置 OPENAI_API_KEY");
  }

  async edit({ image, prompt }: EditInput) {
    const form = new FormData();
    form.append("model", this.model);
    form.append("prompt", prompt);
    form.append("image", new Blob([new Uint8Array(image)], { type: "image/png" }), "input.png");
    form.append("n", "1");
    form.append("size", "auto");
    if (this.quality) form.append("quality", this.quality);
    if (this.fidelity) form.append("input_fidelity", this.fidelity);

    const res = await fetch(`${this.baseUrl}/images/edits`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(Number(process.env.AI_TIMEOUT_MS ?? 240_000)),
    });
    const json = (await res.json().catch(() => ({}))) as {
      data?: { b64_json?: string; url?: string }[];
      error?: { message?: string };
    };
    if (!res.ok) throw new Error(`OpenAI 请求失败 (${res.status}): ${json.error?.message ?? "未知错误"}`);

    const item = json.data?.[0];
    if (item?.b64_json) return { image: Buffer.from(item.b64_json, "base64"), mime: "image/png" };
    if (item?.url) {
      const img = await fetch(item.url);
      return { image: Buffer.from(await img.arrayBuffer()), mime: img.headers.get("content-type") || "image/png" };
    }
    throw new Error("OpenAI 未返回图片");
  }
}
