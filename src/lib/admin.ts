import { cookies } from "next/headers";
import { config } from "./config";
import { sign, unsign } from "./sign";

export const ADMIN_COOKIE = "ff_admin";

export async function isAdmin(): Promise<boolean> {
  if (!config.adminPassword) return false;
  const jar = await cookies();
  const v = unsign(jar.get(ADMIN_COOKIE)?.value);
  if (!v) return false;
  const [tag, exp] = v.split(":");
  return tag === "admin" && Number(exp) > Date.now();
}

export async function setAdminCookie() {
  const jar = await cookies();
  const ttl = 60 * 60 * 8;
  jar.set(ADMIN_COOKIE, sign(`admin:${Date.now() + ttl * 1000}`), {
    httpOnly: true,
    sameSite: "strict",
    secure: config.secureCookies,
    path: "/",
    maxAge: ttl,
  });
}

export async function clearAdminCookie() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
}
