import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { CredentialsSchema } from "@/lib/auth-schema";
import { getCurrentUser, setSessionUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const settings = await getSettings();
  if (!settings.registrationEnabled) {
    return NextResponse.json({ error: "当前暂未开放注册", code: "REGISTRATION_CLOSED" }, { status: 403 });
  }
  const parsed = CredentialsSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const { email, password } = parsed.data;

  if (await prisma.user.findUnique({ where: { email } })) {
    return NextResponse.json({ error: "该邮箱已注册，请直接登录" }, { status: 409 });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const current = await getCurrentUser();

  // 匿名用户注册时直接“升级”，保留已有的生成记录；注册赠送积分
  const bonus = settings.registrationBonusCredits;
  const user =
    current && !current.email
      ? await prisma.user.update({ where: { id: current.id }, data: { email, passwordHash, credits: { increment: bonus } } })
      : await prisma.user.create({ data: { email, passwordHash, credits: bonus } });
  await setSessionUser(user.id);
  return NextResponse.json({ user: { id: user.id, email: user.email, credits: user.credits } });
}
