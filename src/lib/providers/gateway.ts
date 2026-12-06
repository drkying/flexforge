import { fitInside } from "../image";
import { findModel } from "../models";
import { XAIProvider } from "./xai";
import type { EditInput, EditOutput } from "./types";

/** 根据文件头识别图片类型 */
function sniffMime(buf: Buffer, fallback = "image/png") {
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return fallback;
}

function dataUrlToBuffer(url: string): EditOutput {
  const [meta, b64] = url.split(",", 2);
  const buf = Buffer.from(b64, "base64");
  return { image: buf, mime: sniffMime(buf, meta.slice(5).split(";")[0] || "image/png") };
}

function baseUrl() {
  return (process.env.XAI_BASE_URL || "https://api.x.ai/v1").replace(/\/+$/, "");
}

async function readJson(res: Response, name: string) {
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* 非 JSON */
  }
  if (!res.ok) {
    const e = json.error as { message?: string } | string | undefined;
    const detail = ((typeof e === "string" ? e : e?.message) || text.slice(0, 200) || "未知错误").slice(0, 300);
    if (res.status === 401 || res.status === 403) throw new Error(`${name} 鉴权失败 (${res.status})：${detail}`);
    if (res.status === 429) throw new Error(`${name} 请求过于频繁或额度不足 (429)：${detail}`);
    if (res.status === 400 && /moderat|policy|safety|content/i.test(detail)) throw new Error(`图片或提示词未通过内容审核：${detail}`);
    throw new Error(`${name} 请求失败 (${res.status})：${detail}`);
  }
  if (!text.trimStart().startsWith("{")) throw new Error(`${name} 网关返回了非 JSON 响应`);
  return json;
}

async function timed(name: string, fn: (signal: AbortSignal) => Promise<Response>): Promise<Response> {
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS ?? 240_000);
  try {
    return await fn(AbortSignal.timeout(timeoutMs));
  } catch (e) {
    if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) {
      throw new Error(`${name} 生成超时（超过 ${Math.round(timeoutMs / 1000)} 秒）`);
    }
    throw new Error(`无法连接 ${name} 服务：${e instanceof Error ? e.message : e}`);
  }
}

/** gpt-image-*：multipart /images/edits。不传 size：网关输出比例跟随输入图（已按目标比例预裁切）。 */
async function editOpenAI(model: string, { image, prompt }: EditInput): Promise<EditOutput> {
  const input = await fitInside(image, 1536, "jpeg", 90);
  const form = new FormData();
  form.append("model", model);
  form.append("prompt", prompt);
  form.append("n", "1");
  form.append("image", new Blob([new Uint8Array(input)], { type: "image/jpeg" }), "input.jpg");
  const res = await timed(model, (signal) =>
    fetch(`${baseUrl()}/images/edits`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.XAI_API_KEY}`, "User-Agent": "FlexForge/1.0" },
      body: form,
      signal,
    }),
  );
  const json = (await readJson(res, model)) as { data?: { b64_json?: string; url?: string }[] };
  const item = json.data?.[0];
  if (item?.b64_json) {
    const buf = Buffer.from(item.b64_json.replace(/^data:[^;]+;base64,/, ""), "base64");
    return { image: buf, mime: sniffMime(buf) };
  }
  if (item?.url?.startsWith("data:")) return dataUrlToBuffer(item.url);
  if (item?.url) {
    const r = await fetch(item.url, { signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`下载 ${model} 结果失败 (${r.status})`);
    return { image: Buffer.from(await r.arrayBuffer()), mime: r.headers.get("content-type") || "image/png" };
  }
  throw new Error(`${model} 未返回图片（可能被内容审核拦截）`);
}

/** gemini-*：/chat/completions，带 image_config；图片在 choices[0].message.images[0].image_url.url。 */
async function editGemini(model: string, imageSize: string | undefined, { image, prompt, aspectRatio }: EditInput): Promise<EditOutput> {
  const input = await fitInside(image, 2048, "jpeg", 90);
  const body: Record<string, unknown> = {
    model,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: `data:image/jpeg;base64,${input.toString("base64")}` } },
        ],
      },
    ],
  };
  const cfg: Record<string, string> = {};
  if (aspectRatio && aspectRatio !== "free") cfg.aspect_ratio = aspectRatio;
  if (imageSize) cfg.image_size = imageSize;
  if (Object.keys(cfg).length) body.image_config = cfg;
  const res = await timed(model, (signal) =>
    fetch(`${baseUrl()}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.XAI_API_KEY}`, "Content-Type": "application/json", "User-Agent": "FlexForge/1.0" },
      body: JSON.stringify(body),
      signal,
    }),
  );
  const json = (await readJson(res, model)) as {
    choices?: { message?: { content?: unknown; images?: { image_url?: { url?: string } }[] } }[];
  };
  const msg = json.choices?.[0]?.message;
  let url = msg?.images?.[0]?.image_url?.url;
  if (!url && typeof msg?.content === "string") url = msg.content.match(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/)?.[0];
  if (!url?.startsWith("data:")) throw new Error(`${model} 未返回图片（可能被内容审核拦截）`);
  return dataUrlToBuffer(url);
}

/** 按模型清单里的 kind 选择调用方式。 */
export async function editWithModel(modelId: string, input: EditInput): Promise<EditOutput> {
  const m = findModel(modelId);
  if (!process.env.XAI_API_KEY) throw new Error("未配置 XAI_API_KEY");
  if (m.kind === "openai") return editOpenAI(m.id, input);
  if (m.kind === "gemini") return editGemini(m.id, m.imageSize, input);
  return new XAIProvider(m.id).edit(input);
}
