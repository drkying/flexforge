import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { CredentialsSchema } from "@/lib/auth-schema";
import { getCurrentUser, setSessionUser } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const parsed = CredentialsSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const { email, password } = parsed.data;

  if (await prisma.user.findUnique({ where: { email } })) {
    return NextResponse.json({ error: "该邮箱已注册，请直接登录" }, { status: 409 });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const current = await getCurrentUser();

  // 匿名用户注册时直接“升级”，保留已有的生成记录
  const user =
    current && !current.email
      ? await prisma.user.update({ where: { id: current.id }, data: { email, passwordHash } })
      : await prisma.user.create({ data: { email, passwordHash } });
  await setSessionUser(user.id);
  return NextResponse.json({ user: { id: user.id, email: user.email } });
}
