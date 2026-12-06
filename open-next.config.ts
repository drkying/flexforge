import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// 默认配置：无增量缓存 / 队列（本站页面均为动态渲染，数据在 D1 里）。
export default defineCloudflareConfig();
