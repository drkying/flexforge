import type { D1Database, ImagesBinding, Queue, R2Bucket } from "@cloudflare/workers-types";

// wrangler.jsonc 里声明的绑定。只引用类型，不引入 workers 全局运行时类型（会和 DOM 类型冲突）。
declare global {
  interface CloudflareEnv {
    DB: D1Database;
    BUCKET: R2Bucket;
    IMAGES: ImagesBinding;
    JOBS_QUEUE?: Queue<{ jobId: string }>;
    ASSETS: { fetch: typeof fetch };
  }
}
export {};
