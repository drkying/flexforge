// Worker 入口：在 OpenNext 生成的 worker（fetch）之外增加 Queues consumer。
// 生成任务（可能超过 waitUntil 的 30 秒窗口）由队列消费者执行：consumer 的墙钟上限为 15 分钟。
// 消费者通过内部请求 POST /api/internal/run-job 复用 Next 路由里的 runJob（共用 Prisma / R2 / Images 初始化）。
import openNext from "./.open-next/worker.js";

export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

const enc = new TextEncoder();

/** HMAC-SHA256(SESSION_SECRET, "runjob:<jobId>")，base64url；与 src/lib/sign.ts 的 queueToken 一致 */
async function queueToken(secret, jobId) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`runjob:${jobId}`)));
  let s = "";
  for (const b of mac) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export default {
  fetch: openNext.fetch,

  async queue(batch, env, ctx) {
    for (const msg of batch.messages) {
      const jobId = msg.body?.jobId;
      if (!jobId) {
        msg.ack();
        continue;
      }
      try {
        const req = new Request("https://flex.drkying.com/api/internal/run-job", {
          method: "POST",
          headers: { "content-type": "application/json", "x-ff-queue-token": await queueToken(env.SESSION_SECRET, jobId) },
          body: JSON.stringify({ jobId }),
        });
        const res = await openNext.fetch(req, env, ctx);
        if (!res.ok) console.error("[queue] run-job 返回", res.status, (await res.text()).slice(0, 200));
      } catch (e) {
        console.error("[queue] run-job 失败", jobId, e);
      }
      // runJob 自己会把失败写进数据库；不重试，避免重复调用 AI 与重复扣费
      msg.ack();
    }
  },
};
