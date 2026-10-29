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

/**
 * 投递生成任务。优先走 Queues（consumer 墙钟上限 15 分钟，适合真实 AI 调用）；
 * 没有队列绑定时（例如没配置 Queues 的本地环境）退回 ctx.waitUntil（约 30 秒窗口）。
 */
export async function enqueueJob(jobId: string, run: () => Promise<unknown>) {
  const queue = cfEnv().JOBS_QUEUE;
  if (queue) {
    await queue.send({ jobId });
    return "queue" as const;
  }
  runInBackground(run());
  return "waitUntil" as const;
}
