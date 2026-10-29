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
 * 经验：
 * - 指令式编辑模型对“简短、正向”的服装描述更听话，长串“不要换成泳装”之类的否定反而诱发换装；
 * - 但构图必须明确锁死（同一裁切、同一机位、不许拉远、肢体与手位置不变），否则自拍类照片会被重新构图。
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
    "This is an in-place photo edit. Return the same photograph with the exact same framing, crop, camera position, camera distance, lens and angle; do not zoom out, do not re-compose and do not reveal any area outside the original frame.",
    `The only change: the person's body now has ${look}.`,
    "Every limb, hand and finger stays exactly where it is in the original, in the same pose and gesture; the body only gets more muscular in place.",
    opts.keepClothing
      ? "They are still fully dressed in exactly the same outfit as in the photo: the same top with the same printed graphics, logos and text, the same shorts, skirt or trousers with the same original length, the same footwear and accessories. The clothes simply fit a little tighter over the new muscles."
      : "They stay dressed in the same kind of outfit with the same colors, prints and coverage; the clothes may be re-fitted to the new physique.",
    "Keep the identical face, facial features, expression, skin tone, hairstyle and identity, and keep the background, objects, lighting and colors pixel-for-pixel the same.",
    "Photorealistic, realistic and proportional anatomy, no added text or watermarks.",
  ].join(" ");
}

/**
 * 场景写真（mode=scene）提示词：保留人物身份，替换服装与场景。
 * 模板的 promptFragment 描述新服装 / 场景（以及该模板专属的安全约束）。
 */
export function buildScenePrompt(opts: { fragment: string; aspectRatio?: string | null; allowBrands?: boolean }) {
  const fragment = opts.fragment.trim().replace(/[.。]+$/, "");
  const framing =
    opts.aspectRatio === "1:1"
      ? "square composition"
      : opts.aspectRatio === "3:4"
        ? "vertical portrait composition"
        : opts.aspectRatio === "4:3"
          ? "horizontal landscape composition"
          : "a natural composition";
  return [
    "Create a new photorealistic photo of the same person shown in the input image.",
    "Preserve their identity exactly: the same face, facial features, face shape, eyes, nose, mouth, skin tone, hairstyle, hair color, apparent age and body type, so friends would instantly recognize them.",
    `New scene: the person ${fragment}.`,
    `Use ${framing}, realistic lighting that matches the new setting, natural skin texture and realistic proportions.`,
    opts.allowBrands
      ? "The person is an adult. No nudity, no sexual content, no minors. Brand names, characters and logos explicitly named above are intended; do not add any other text; no watermarks."
      : "The person is an adult. No nudity, no sexual content, no minors. Do not add real company logos, brand names, flags or text; no watermarks.",
  ].join(" ");
}

/**
 * 创意玩法（mode=creative）提示词：风格化输出（玩偶、手办、贴纸、拼图等），
 * 仍保留可辨认的人物特征。模板的 promptFragment 是对目标画面的完整描述（名词短语）。
 */
export function buildCreativePrompt(opts: { fragment: string; aspectRatio?: string | null; allowBrands?: boolean }) {
  const fragment = opts.fragment.trim().replace(/[.。]+$/, "");
  const framing =
    opts.aspectRatio === "1:1" ? "square" : opts.aspectRatio === "3:4" ? "vertical" : opts.aspectRatio === "4:3" ? "horizontal" : "natural";
  return [
    "Using the person in the input image as the reference, create a new image:",
    `${fragment}.`,
    "Keep the person clearly recognizable in every depiction: the same face shape, eye shape, distinctive facial features, skin tone, hairstyle, hair colour and apparent age, adapted naturally to the art style.",
    `Use a ${framing} composition with a polished, high-quality finish.`,
    opts.allowBrands
      ? "The person is an adult. No nudity, no sexual content, no minors. Existing characters, brands and logos explicitly named above are intended; only include text that is explicitly specified above; no watermarks."
      : "The person is an adult. No nudity, no sexual content, no minors. Original design only: no existing cartoon, anime or game characters, no real brand logos or trademarks; only include text that is explicitly specified above; no watermarks.",
  ].join(" ");
}

/**
 * 明确使用真实品牌 / IP（角色名、刊名、球队名等）的预设：其提示词里直接写原名，
 * 并且不附带“不要现有角色 / 商标 / 品牌 Logo”的约束。其余预设保持原约束。
 */
export const BRAND_PRESET_SLUGS: ReadonlySet<string> = new Set([
  "myojbk-anime-crew-fisheye-selfie",
  "myojbk-dragon-ball-fisheye-selfie",
  "myojbk-maplestory-fisheye-selfie",
  "myojbk-minecraft-world",
  "myojbk-zara-man-magazine-cover",
  "myojbk-gq-magazine-cover",
  "myojbk-harper-s-bazaar-men-cover",
  "myojbk-baseball-crowd-lotte-giants",
  "myojbk-baseball-crowd-bear-cup",
]);

/** 按风格模式选择提示词构建方式 */
export function buildPresetPrompt(
  preset: { slug?: string; mode: string; promptFragment: string; aspectRatio: string },
  body: { intensity: Intensity; style: Style; keepClothing: boolean },
) {
  const allowBrands = !!preset.slug && BRAND_PRESET_SLUGS.has(preset.slug);
  if (preset.mode === "scene") return buildScenePrompt({ fragment: preset.promptFragment, aspectRatio: preset.aspectRatio, allowBrands });
  if (preset.mode === "creative") return buildCreativePrompt({ fragment: preset.promptFragment, aspectRatio: preset.aspectRatio, allowBrands });
  return buildPrompt({ ...body, presetFragment: preset.promptFragment });
}
