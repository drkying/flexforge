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

export function buildPrompt(opts: {
  intensity: Intensity;
  style: Style;
  keepClothing: boolean;
  /** 灵感广场风格预设的提示词片段（英文），设置后替代基础体型风格描述 */
  presetFragment?: string | null;
}) {
  const look = opts.presetFragment?.trim()
    ? `Target look: ${opts.presetFragment.trim().replace(/[.。]+$/, "")}.`
    : null;
  return [
    look
      ? `Edit this photo so that the person's body has ${INTENSITY_TEXT[opts.intensity]}.`
      : `Edit this photo so that the person's body has ${INTENSITY_TEXT[opts.intensity]}, in ${STYLE_TEXT[opts.style]}.`,
    ...(look ? [look] : []),
    "Only change the body shape and musculature (shoulders, chest, arms, back, abdomen, legs).",
    "Keep the face exactly the same: identical facial features, expression, skin tone, hairstyle and identity. Do not beautify or alter the face.",
    "Keep the background, lighting, camera angle, framing, pose and image composition unchanged.",
    opts.keepClothing
      ? "Keep the same clothing (style, color, pattern); let it fit naturally over the new physique. Do not remove or reveal clothing."
      : "Clothing may be adjusted only as needed to fit the new physique, keeping the same style and color. Do not create nudity.",
    "Anatomy must look realistic and proportional; keep the same number of limbs and fingers. Photorealistic, high detail, no text or watermarks.",
  ].join(" ");
}
