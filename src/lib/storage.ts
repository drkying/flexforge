import { cfEnv } from "./cf";

export interface Storage {
  put(key: string, data: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
}

const SAFE_KEY = /^[a-zA-Z0-9/_\-.]+$/;
function assertKey(key: string) {
  if (!SAFE_KEY.test(key) || key.includes("..")) throw new Error("非法的存储 key");
}

/** Cloudflare R2（binding：BUCKET）。上传图、生成结果、推广二维码都存这里。 */
class R2Storage implements Storage {
  private get bucket() {
    const b = cfEnv().BUCKET;
    if (!b) throw new Error("未找到 R2 绑定 BUCKET（检查 wrangler.jsonc 的 r2_buckets）");
    return b;
  }
  async put(key: string, data: Uint8Array, contentType: string) {
    assertKey(key);
    await this.bucket.put(key, data, { httpMetadata: { contentType } });
  }
  async get(key: string) {
    assertKey(key);
    const obj = await this.bucket.get(key);
    if (!obj) return null;
    return Buffer.from(await obj.arrayBuffer());
  }
  async delete(key: string) {
    assertKey(key);
    await this.bucket.delete(key);
  }
}

export function storage(): Storage {
  return new R2Storage();
}
