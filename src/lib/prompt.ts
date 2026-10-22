import type { Intensity, Style } from "./options";

const INTENSITY_TEXT: Record<Intensity, string> = {
  light: "a subtle, believable increase in muscle tone and definition, as if after a few months of consistent training",
  medium: "a clearly athletic, well-trained physique with visible muscle definition",
  strong: "a powerful, muscular physique with noticeably broader shoulders, a thicker chest, back and arms",
  extreme: "an extremely muscular, competition-level bodybuilder physique with very large, highly defined muscles",
};

const STYLE_TEXT: Record<Style, string> = {
  natural: "a natural gym-goer look",
  athlete: "a functional athlete look, like a sprinter or fighter",
  lean: "a lean, low body-fat look with sharp abdominal definition",
  bodybuilder: "a classic bodybuilding look with full muscle bellies and strong separation",
};

/**
 * 生成图像编辑提示词。
 * 实测 Grok Imagine 等指令式编辑模型对“简短、正向”的描述更听话：
 * 长串否定约束（如“不要变成泳装”）反而容易诱发换装，因此这里只用正向描述锁定不变的部分。
 */
export function buildPrompt(opts: {
  intensity: Intensity;
  style: Style;
  keepClothing: boolean;
  /** 灵感广场风格预设的提示词片段（英文），设置后替代基础体型风格描述 */
  presetFragment?: string | null;
}) {
  const fragment = opts.presetFragment?.trim().replace(/[.。]+$/, "");
  const look = fragment
    ? `${INTENSITY_TEXT[opts.intensity]}, specifically ${fragment}`
    : `${INTENSITY_TEXT[opts.intensity]}, in ${STYLE_TEXT[opts.style]}`;
  return [
    "Same photo, same person, same outfit, same background.",
    `The only change: the person now has ${look}.`,
    opts.keepClothing
      ? "They are still fully dressed in exactly the same outfit as in the photo: the same top, the same shorts, skirt or trousers with the same original length and loose fit, the same footwear and accessories. The clothes simply fit a little tighter over the new muscles."
      : "They stay dressed in the same kind of outfit with the same colors and coverage; the clothes may be re-fitted to the new physique.",
    "Keep the identical face, facial features, expression, skin tone, hairstyle and identity, and the same pose, camera angle, framing, lighting and background.",
    "Photorealistic, realistic and proportional anatomy, no text or watermarks.",
  ].join(" ");
}
