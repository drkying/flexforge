import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { CredentialsSchema } from "@/lib/auth-schema";
import { getCurrentUser, setSessionUser } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const parsed = CredentialsSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "邮箱或密码错误" }, { status: 400 });
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
  }

  // 把当前匿名会话里的生成记录合并到登录账号
  const current = await getCurrentUser();
  if (current && !current.email && current.id !== user.id) {
    await prisma.job.updateMany({ where: { userId: current.id }, data: { userId: user.id } });
    await prisma.user.delete({ where: { id: current.id } }).catch(() => {});
  }
  await setSessionUser(user.id);
  return NextResponse.json({ user: { id: user.id, email: user.email } });
}
