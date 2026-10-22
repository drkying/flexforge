import type { EditInput, ImageEditProvider } from "./types";

type Prediction = {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output?: string | string[] | null;
  error?: string | null;
  urls?: { get?: string };
};

/** Replicate 上的指令式图像编辑模型（默认 FLUX Kontext），可通过环境变量切换模型。 */
export class ReplicateProvider implements ImageEditProvider {
  readonly name = "replicate";
  private token = process.env.REPLICATE_API_TOKEN || "";
  private model = process.env.REPLICATE_MODEL || "black-forest-labs/flux-kontext-pro";
  private imageField = process.env.REPLICATE_IMAGE_FIELD || "input_image";

  constructor() {
    if (!this.token) throw new Error("AI_PROVIDER=replicate 需要设置 REPLICATE_API_TOKEN");
  }

  private headers() {
    return { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" };
  }

  async edit({ image, prompt }: EditInput) {
    const timeoutMs = Number(process.env.AI_TIMEOUT_MS ?? 240_000);
    const deadline = Date.now() + timeoutMs;
    const input: Record<string, unknown> = {
      prompt,
      [this.imageField]: `data:image/png;base64,${image.toString("base64")}`,
      output_format: "png",
    };
    if (this.model.includes("kontext")) input.aspect_ratio = "match_input_image";

    const res = await fetch(`https://api.replicate.com/v1/models/${this.model}/predictions`, {
      method: "POST",
      headers: { ...this.headers(), Prefer: "wait=60" },
      body: JSON.stringify({ input }),
    });
    let pred = (await res.json()) as Prediction & { detail?: string };
    if (!res.ok) throw new Error(`Replicate 请求失败 (${res.status}): ${pred.detail ?? "未知错误"}`);

    while (pred.status === "starting" || pred.status === "processing") {
      if (Date.now() > deadline) throw new Error("Replicate 生成超时");
      await new Promise((r) => setTimeout(r, 2000));
      const poll = await fetch(pred.urls?.get ?? `https://api.replicate.com/v1/predictions/${pred.id}`, {
        headers: this.headers(),
      });
      pred = (await poll.json()) as Prediction;
    }
    if (pred.status !== "succeeded") throw new Error(`Replicate 生成失败: ${pred.error ?? pred.status}`);

    const url = Array.isArray(pred.output) ? pred.output[0] : pred.output;
    if (!url) throw new Error("Replicate 未返回图片");
    const img = await fetch(url);
    if (!img.ok) throw new Error(`下载 Replicate 结果失败 (${img.status})`);
    return { image: Buffer.from(await img.arrayBuffer()), mime: img.headers.get("content-type") || "image/png" };
  }
}
