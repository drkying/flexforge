import { getCloudflareContext } from "@opennextjs/cloudflare";

/** 当前请求的 Cloudflare 绑定（D1 / R2 / IMAGES / ASSETS 等） */
export function cfEnv() {
  return getCloudflareContext().env as unknown as CloudflareEnv;
}

/** 请求结束后继续执行的后台任务（生成任务）。 */
export function runInBackground(p: Promise<unknown>) {
  const { ctx } = getCloudflareContext();
  ctx.waitUntil(p.catch((e) => console.error("[background]", e)));
}
