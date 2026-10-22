import { config } from "../config";
import { MockProvider } from "./mock";
import { OpenAIProvider } from "./openai";
import { ReplicateProvider } from "./replicate";
import { XAIProvider } from "./xai";
import type { ImageEditProvider } from "./types";

export type { ImageEditProvider } from "./types";

/** 根据 AI_PROVIDER 选择图像编辑服务。新增服务时实现 ImageEditProvider 并在此注册即可。 */
export function getProvider(name = config.aiProvider): ImageEditProvider {
  switch (name) {
    case "openai":
      return new OpenAIProvider();
    case "replicate":
      return new ReplicateProvider();
    case "xai":
    case "grok":
      return new XAIProvider();
    case "mock":
      return new MockProvider();
    default:
      throw new Error(`未知的 AI_PROVIDER: ${name}`);
  }
}
