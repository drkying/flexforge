import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { queueToken } from "@/lib/sign";
import { runJob } from "@/lib/jobs";

export const dynamic = "force-dynamic";

/** 仅供队列 consumer（worker-entry.mjs）调用：带有 SESSION_SECRET 派生的令牌才会执行生成任务。 */
export async function POST(req: Request) {
  let jobId = "";
  try {
    jobId = String(((await req.json()) as { jobId?: string }).jobId ?? "");
  } catch {
    /* 非 JSON */
  }
  const given = Buffer.from(req.headers.get("x-ff-queue-token") ?? "");
  const expected = Buffer.from(jobId ? queueToken(jobId) : "x");
  if (!jobId || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return new NextResponse("Not found", { status: 404 });
  }
  await runJob(jobId);
  return NextResponse.json({ ok: true });
}
