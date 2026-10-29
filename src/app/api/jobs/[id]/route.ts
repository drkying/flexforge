import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { failIfStale, publicJob } from "@/lib/jobs";
import { storage } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const found = await prisma.job.findUnique({ where: { id } });
  if (!found || !user || found.userId !== user.id) {
    return NextResponse.json({ error: "任务不存在" }, { status: 404 });
  }
  const job = await failIfStale(found);
  return NextResponse.json({ job: publicJob(job) });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const job = await prisma.job.findUnique({ where: { id } });
  if (!job || !user || job.userId !== user.id) {
    return NextResponse.json({ error: "任务不存在" }, { status: 404 });
  }
  await prisma.job.delete({ where: { id } });
  for (const key of [job.inputKey, job.outputKey]) {
    if (key) await storage().delete(key).catch((e) => console.error("删除文件失败", key, e));
  }
  return NextResponse.json({ ok: true });
}
