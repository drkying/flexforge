import { cookies } from "next/headers";
import { prisma } from "./db";
import { config } from "./config";
import { sign, unsign } from "./sign";

export const SESSION_COOKIE = "ff_sid";
const ONE_YEAR = 60 * 60 * 24 * 365;

/** 读取当前会话用户（不存在则返回 null，不创建）。 */
export async function getCurrentUser() {
  const jar = await cookies();
  const userId = unsign(jar.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId } });
}

/** 读取或创建匿名用户。仅能在 Route Handler / Server Action 中调用（需要写 cookie）。 */
export async function getOrCreateUser() {
  const existing = await getCurrentUser();
  if (existing) return existing;
  const user = await prisma.user.create({ data: {} });
  await setSessionUser(user.id);
  return user;
}

export async function setSessionUser(userId: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, sign(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: config.secureCookies,
    path: "/",
    maxAge: ONE_YEAR,
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
