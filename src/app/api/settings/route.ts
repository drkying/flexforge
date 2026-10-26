import { NextResponse } from "next/server";
import { getSettings, publicSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** 前端可见的站点设置（不含任何密钥） */
export async function GET() {
  return NextResponse.json({ settings: publicSettings(await getSettings()) });
}
