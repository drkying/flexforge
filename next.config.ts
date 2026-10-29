import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  // 部署到 Cloudflare Workers（@opennextjs/cloudflare）：不需要 output: standalone，
  // 也不需要把 sharp / @prisma/client / bcryptjs 外置（打包进 Worker；图片由 Images binding 处理）。
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
};

// 让 `next dev` 也能读到 wrangler.jsonc 里的 D1 / R2 / IMAGES 绑定（miniflare 本地模拟）
initOpenNextCloudflareForDev();

export default nextConfig;
