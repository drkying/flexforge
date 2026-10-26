import { storage } from "@/lib/storage";
import { PROMO_QR_KEY } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";



/** 等待页推广卡片的二维码图片（后台上传） */
export async function GET() {
  const img = await storage().get(PROMO_QR_KEY);
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=300" },
  });
}
