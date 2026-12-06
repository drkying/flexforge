import { cfEnv } from "../cf";
import { transformImage } from "../image";
import type { EditInput, ImageEditProvider } from "./types";

/**
 * 演示用 Provider：不调用任何外部 AI，只做简单调色并加上 "MOCK" 角标，
 * 让整个流程在没有 API Key 的情况下也能跑通。
 * 使用 Cloudflare Images binding：调色用 transform，角标用 .text() + .draw()；
 * 任一步不被支持（例如本地低保真环境）就逐级降级，最后至少原样输出 PNG。
 */
export class MockProvider implements ImageEditProvider {
  readonly name = "mock";

  async edit({ image, width, height }: EditInput) {
    const delay = Number(process.env.MOCK_DELAY_MS ?? 1500);
    if (delay > 0) await new Promise((r) => setTimeout(r, delay));

    const fontSize = Math.max(14, Math.round(Math.min(width, height) / 22));
    const pad = Math.round(fontSize * 0.6);
    const toStream = () => new Blob([image as unknown as BlobPart]).stream() as ReadableStream<Uint8Array>;
    const effects = { brightness: 1.04, contrast: 1.12, saturation: 1.25, sharpen: 1.2 };

    // 1) 调色 + 文字角标
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const images = cfEnv().IMAGES as any;
      const out = await images
        .input(toStream())
        .transform(effects)
        .draw(images.text("MOCK PREVIEW", { color: "#ea580c", size: fontSize }), { top: pad, right: pad })
        .output({ format: "image/png" });
      return { image: Buffer.from(await out.response().arrayBuffer()), mime: "image/png" };
    } catch (e) {
      console.warn("[mock] 调色+角标不可用，降级：", e instanceof Error ? e.message : e);
    }
    // 2) 仅调色
    try {
      return { image: await transformImage(image, effects, "png"), mime: "image/png" };
    } catch (e) {
      console.warn("[mock] 调色不可用，降级为原样输出：", e instanceof Error ? e.message : e);
    }
    // 3) 原样重编码
    return { image: await transformImage(image, {}, "png"), mime: "image/png" };
  }
}
