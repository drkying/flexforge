// 集中读取环境变量，避免在各处散落 process.env
function num(v: string | undefined, d: number) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
}

export const config = {
  appName: process.env.NEXT_PUBLIC_APP_NAME || "FlexForge 肌塑",
  sessionSecret: process.env.SESSION_SECRET || "",
  adminPassword: process.env.ADMIN_PASSWORD || "",
  maxUploadMb: num(process.env.MAX_UPLOAD_MB, 10),
  dailyLimit: num(process.env.DAILY_LIMIT, 20),
  aiProvider: (process.env.AI_PROVIDER || "mock").toLowerCase(),
  storageDriver: (process.env.STORAGE_DRIVER || "local").toLowerCase(),
  storageDir: process.env.STORAGE_DIR || "./data/uploads",
  secureCookies: process.env.COOKIE_SECURE === "true",
};

export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;

export function getSessionSecret(): string {
  if (config.sessionSecret.length >= 16) return config.sessionSecret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET 未设置或长度不足 16 位");
  }
  return "dev-only-insecure-session-secret";
}
