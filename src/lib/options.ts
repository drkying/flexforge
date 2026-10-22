// 前后端共享的生成选项定义
export const INTENSITIES = [
  { id: "light", label: "轻度紧致", desc: "线条更清晰，变化自然" },
  { id: "medium", label: "健身有型", desc: "明显的肌肉轮廓" },
  { id: "strong", label: "强壮厚实", desc: "肩背胸臂全面增厚" },
  { id: "extreme", label: "健美冠军", desc: "舞台级别的夸张体格" },
] as const;

export const STYLES = [
  { id: "natural", label: "自然健身", desc: "日常健身房练出来的感觉" },
  { id: "athlete", label: "运动员", desc: "功能型、爆发力身材" },
  { id: "lean", label: "精瘦线条", desc: "低体脂、腹肌分明" },
  { id: "bodybuilder", label: "健美比赛", desc: "围度大、分离度高" },
] as const;

export type Intensity = (typeof INTENSITIES)[number]["id"];
export type Style = (typeof STYLES)[number]["id"];

export const INTENSITY_IDS = INTENSITIES.map((i) => i.id) as [Intensity, ...Intensity[]];
export const STYLE_IDS = STYLES.map((s) => s.id) as [Style, ...Style[]];

export function labelOf(list: readonly { id: string; label: string }[], id: string) {
  return list.find((x) => x.id === id)?.label ?? id;
}
