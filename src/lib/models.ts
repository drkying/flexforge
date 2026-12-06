/**
 * 管理员可选的图像模型清单（经 cliproxy 网关，同一个 XAI_API_KEY）。
 * 清单来自环境变量 IMAGE_MODELS（wrangler.jsonc 的 vars，JSON 数组），改清单只需改配置后重新部署，前端不写死。
 * 每个模型的 kind 决定调用方式：
 * - xai：POST /images/edits，JSON，body.image.url 为 data URI，支持 aspect_ratio / resolution
 * - openai：POST /images/edits，multipart（image 文件），输出比例跟随输入图（所以先按比例预裁切）
 * - gemini：POST /chat/completions，messages 带图，image_config.aspect_ratio / image_size，结果在 message.images[0]
 */
export type ModelKind = "xai" | "openai" | "gemini";

export type ImageModel = {
  id: string;
  label: string;
  kind: ModelKind;
  note?: string;
  /** gemini：image_size，例如 "2K"（不支持的模型不要填） */
  imageSize?: string;
};

const KINDS: ModelKind[] = ["xai", "openai", "gemini"];

export function defaultModelId(): string {
  return process.env.XAI_IMAGE_MODEL || "grok-imagine-image";
}

export function inferKind(id: string): ModelKind {
  if (/^gpt-image/i.test(id)) return "openai";
  if (/^gemini/i.test(id)) return "gemini";
  return "xai";
}

/** 读取模型清单；未配置时只有默认模型。 */
export function listModels(): ImageModel[] {
  let out: ImageModel[] = [];
  try {
    const raw = JSON.parse(process.env.IMAGE_MODELS || "[]");
    if (Array.isArray(raw)) {
      out = raw
        .filter((m) => m && typeof m.id === "string" && /^[a-zA-Z0-9._-]{1,64}$/.test(m.id))
        .map((m) => ({
          id: m.id as string,
          label: typeof m.label === "string" && m.label ? m.label : (m.id as string),
          kind: (KINDS.includes(m.kind) ? m.kind : inferKind(m.id)) as ModelKind,
          note: typeof m.note === "string" ? m.note : undefined,
          imageSize: typeof m.imageSize === "string" ? m.imageSize : undefined,
        }));
    }
  } catch {
    /* 配置不是合法 JSON：退回默认模型 */
  }
  const def = defaultModelId();
  if (!out.some((m) => m.id === def)) out.unshift({ id: def, label: def, kind: inferKind(def) });
  return out;
}

/** 按 id 找模型；清单里没有（例如已下架）时按 id 推断调用方式，保证排队中的任务仍可执行。 */
export function findModel(id: string): ImageModel {
  return listModels().find((m) => m.id === id) ?? { id, label: id, kind: inferKind(id) };
}

export function modelLabel(id: string | null | undefined): string | null {
  if (!id) return null;
  return listModels().find((m) => m.id === id)?.label ?? id;
}
