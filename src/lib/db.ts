import { PrismaClient } from "@prisma/client/wasm";
import { PrismaD1 } from "@prisma/adapter-d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Cloudflare D1：每个请求从 env.DB 取得绑定并创建 PrismaClient。
 * Worker isolate 可能被多个请求复用，所以按 D1 绑定对象缓存（同一绑定只创建一次）。
 * `prisma` 是一个惰性代理，调用方仍然可以像以前一样直接 `prisma.user.findUnique(...)`。
 */
const clients = new WeakMap<object, PrismaClient>();

export function getDb(): PrismaClient {
  const { env } = getCloudflareContext();
  const d1 = (env as unknown as CloudflareEnv).DB;
  if (!d1) throw new Error("未找到 D1 绑定 DB（检查 wrangler.jsonc 的 d1_databases）");
  let client = clients.get(d1);
  if (!client) {
    client = new PrismaClient({ adapter: new PrismaD1(d1) });
    clients.set(d1, client);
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
