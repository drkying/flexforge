import sharp from "sharp";
import type { EditInput, ImageEditProvider } from "./types";

/**
 * 演示用 Provider：不调用任何外部 AI，只做简单调色并加上 "MOCK" 角标，
 * 让整个流程在没有 API Key 的情况下也能跑通。
 */
export class MockProvider implements ImageEditProvider {
  readonly name = "mock";

  async edit({ image, width, height }: EditInput) {
    const delay = Number(process.env.MOCK_DELAY_MS ?? 1500);
    if (delay > 0) await new Promise((r) => setTimeout(r, delay));

    const fontSize = Math.max(14, Math.round(Math.min(width, height) / 22));
    const pad = Math.round(fontSize * 0.6);
    const label = "MOCK PREVIEW";
    const boxW = Math.round(label.length * fontSize * 0.68 + pad * 2);
    const boxH = Math.round(fontSize + pad * 1.6);
    const svg = Buffer.from(
      `<svg width="${boxW}" height="${boxH}" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" rx="${pad}" fill="rgba(234,88,12,0.85)"/>
        <text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle"
          font-family="sans-serif" font-weight="700" font-size="${fontSize}" fill="#fff">${label}</text>
      </svg>`,
    );

    const out = await sharp(image)
      .modulate({ saturation: 1.25, brightness: 1.04 })
      .linear(1.12, -10)
      .sharpen({ sigma: 1.2 })
      .composite([{ input: svg, top: pad, left: Math.max(0, width - boxW - pad) }])
      .png()
      .toBuffer();
    return { image: out, mime: "image/png" };
  }
}
