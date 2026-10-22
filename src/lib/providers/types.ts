export interface EditInput {
  /** 规范化后的 PNG 图片 */
  image: Buffer;
  width: number;
  height: number;
  prompt: string;
}

export interface EditOutput {
  image: Buffer;
  mime: string;
}

export interface ImageEditProvider {
  readonly name: string;
  edit(input: EditInput): Promise<EditOutput>;
}
