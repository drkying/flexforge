export interface EditInput {
  /** 规范化后的 PNG 图片 */
  image: Buffer;
  width: number;
  height: number;
  prompt: string;
  /** 期望输出画幅：1:1 / 3:4 / 4:3；空或 free = 跟随原图 */
  aspectRatio?: string | null;
  /** 画质档位：hd 时 openai 发送 quality=high（可用 OPENAI_HD_QUALITY 覆盖），xai 使用 2k */
  quality?: "standard" | "hd";
}

export interface EditOutput {
  image: Buffer;
  mime: string;
}

export interface ImageEditProvider {
  readonly name: string;
  edit(input: EditInput): Promise<EditOutput>;
}
