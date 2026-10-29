import crypto from "node:crypto";
import { getSessionSecret } from "./config";

export function sign(value: string): string {
  const mac = crypto.createHmac("sha256", getSessionSecret()).update(value).digest("base64url");
  return `${value}.${mac}`;
}

export function unsign(signed: string | undefined | null): string | null {
  if (!signed) return null;
  const i = signed.lastIndexOf(".");
  if (i <= 0) return null;
  const value = signed.slice(0, i);
  const expected = Buffer.from(sign(value));
  const given = Buffer.from(signed);
  if (expected.length !== given.length) return null;
  return crypto.timingSafeEqual(expected, given) ? value : null;
}

export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** 队列 consumer → /api/internal/run-job 的内部令牌：HMAC-SHA256(SESSION_SECRET, "runjob:<jobId>")，base64url */
export function queueToken(jobId: string): string {
  return crypto.createHmac("sha256", getSessionSecret()).update(`runjob:${jobId}`).digest("base64url");
}
