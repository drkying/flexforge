import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { safeEqual } from "@/lib/sign";
import { setAdminCookie } from "@/lib/admin";

export async function POST(req: Request) {
  if (!config.adminPassword) {
    return NextResponse.json({ error: "未配置 ADMIN_PASSWORD，后台已禁用" }, { status: 503 });
  }
  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if (typeof body.password !== "string" || !safeEqual(body.password, config.adminPassword)) {
    await new Promise((r) => setTimeout(r, 500));
    return NextResponse.json({ error: "密码错误" }, { status: 401 });
  }
  await setAdminCookie();
  return NextResponse.json({ ok: true });
}
