import { PrismaClient } from "@prisma/client/wasm";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Cloudflare D1：每个请求从 env.DB 取得绑定并创建 PrismaClient。
 * 注意不能在 isolate 里跨请求共享同一个 PrismaClient：并发请求会共用引擎内部的 Promise，
 * Workers 报 “A promise was resolved or rejected from a different request context”，
 * 严重时请求被判定为 hung 而被取消（队列里的生成任务就会永远停在 PROCESSING）。
 * 所以按请求上下文（ctx，每次 fetch / queue 调用各一个）缓存：同一请求内复用，不同请求互不干扰。
 * `prisma` 是一个惰性代理，调用方仍然可以像以前一样直接 `prisma.user.findUnique(...)`。
 */
const clients = new WeakMap<object, PrismaClient>();

export function getDb(): PrismaClient {
  const { env, ctx } = getCloudflareContext();
  const d1 = (env as unknown as CloudflareEnv).DB;
  if (!d1) throw new Error("未找到 D1 绑定 DB（检查 wrangler.jsonc 的 d1_databases）");
  let client = clients.get(ctx as object);
  if (!client) {
    client = new PrismaClient({ adapter: new PrismaD1(d1) });
    clients.set(ctx as object, client);
  }
  return client;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getDb();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
