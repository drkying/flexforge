import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { queueToken } from "@/lib/sign";
import { markJobFailed, runJob } from "@/lib/jobs";

export const dynamic = "force-dynamic";

/** 仅供队列 consumer（worker-entry.mjs）调用：带有 SESSION_SECRET 派生的令牌才会执行生成任务。 */
export async function POST(req: Request) {
  let jobId = "";
  let fail = "";
  try {
    const body = (await req.json()) as { jobId?: string; fail?: string };
    jobId = String(body.jobId ?? "");
    fail = typeof body.fail === "string" ? body.fail : "";
  } catch {
    /* 非 JSON */
  }
  const given = Buffer.from(req.headers.get("x-ff-queue-token") ?? "");
  const expected = Buffer.from(jobId ? queueToken(jobId) : "x");
  if (!jobId || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return new NextResponse("Not found", { status: 404 });
  }
  // consumer 在 run-job 调用本身失败（异常 / 非 2xx）时回调 fail，立即把任务标记为失败
  if (fail) {
    await markJobFailed(jobId, fail);
    return NextResponse.json({ ok: true, failed: true });
  }
  try {
    await runJob(jobId);
  } catch (e) {
    // runJob 内部已处理 AI 错误；走到这里多半是写库失败等意外，兜底再写一次失败状态
    console.error("[run-job] runJob 抛出", jobId, e);
    await markJobFailed(jobId, `生成任务异常：${e instanceof Error ? e.message : String(e)}`).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
