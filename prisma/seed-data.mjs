// FlexForge 玩法（一级分类）与子分类种子数据（seed.mjs 使用）。
// 原有的 51 个原创预设与 12 个效果展示已于 2026-10-29 删除（备份见部署记录），目前预设只来自 seed-myojbk.mjs。

// ───────────────────────── 玩法（一级分类）与子分类 ─────────────────────────
export const PLAY_MODES = [
  { id: "body", name: "增肌塑形", nameEn: "Muscle Sculpt", description: "只改身材线条，脸、服装和背景保持原样", kind: "body", order: 10 },
  { id: "scene", name: "场景写真", nameEn: "Scene Portraits", description: "保留你的脸，换装、换场景、换画风", kind: "creative", order: 20 },
  { id: "creative", name: "创意贴纸拼图", nameEn: "Stickers & Collage", description: "玩偶、贴纸、表情包与多格拼图", kind: "creative", order: 30 },
];

export const SUB_CATEGORIES = [
  { id: "natural", modeId: "body", name: "自然健身", nameEn: "Natural", description: "日常可达成的健康体态", order: 10 },
  { id: "lean", modeId: "body", name: "精瘦线条", nameEn: "Lean", description: "低体脂、线条清晰", order: 20 },
  { id: "athlete", modeId: "body", name: "运动员", nameEn: "Athlete", description: "为运动表现而生的身材", order: 30 },
  { id: "strength", modeId: "body", name: "力量型", nameEn: "Strength", description: "厚实、有分量的体格", order: 40 },
  { id: "bodybuilding", modeId: "body", name: "健美舞台", nameEn: "Bodybuilding", description: "围度与分离度拉满", order: 50 },
  { id: "sculpt", modeId: "body", name: "局部塑形", nameEn: "Targeted", description: "针对某个部位重点强化", order: 60 },
  { id: "scene", modeId: "scene", name: "主题场景", nameEn: "Themed Scenes", description: "换装换场景，保留你的脸", order: 10 },
  { id: "portrait", modeId: "scene", name: "人像风格", nameEn: "Portrait Styles", description: "职业照、胶片、电影感与海报", order: 20 },
  { id: "toy", modeId: "creative", name: "玩偶手办", nameEn: "Toys & Figures", description: "把你变成毛绒玩偶、手办和纪念品", order: 10 },
  { id: "sticker", modeId: "creative", name: "贴纸表情", nameEn: "Stickers", description: "表情包、剪纸贴纸与像素头像", order: 20 },
  { id: "collage", modeId: "creative", name: "多格拼图", nameEn: "Collages", description: "四宫格、漫画分格与设定图", order: 30 },
];
