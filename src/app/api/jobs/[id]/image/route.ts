import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { isAdmin } from "@/lib/admin";
import { storage } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") === "output" ? "output" : "input";
  const download = url.searchParams.get("download") === "1";

  const job = await prisma.job.findUnique({ where: { id } });
  if (!job) return new Response("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (job.userId !== user?.id && !(await isAdmin())) return new Response("Not found", { status: 404 });

  const key = kind === "output" ? job.outputKey : job.inputKey;
  if (!key) return new Response("Not ready", { status: 404 });
  const data = await storage().get(key);
  if (!data) return new Response("Not found", { status: 404 });

  const headers: Record<string, string> = {
    "Content-Type": "image/png",
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  };
  if (download) {
    headers["Content-Disposition"] = `attachment; filename="flexforge-${job.id}-${kind}.png"`;
  }
  return new Response(new Uint8Array(data), { headers });
}
