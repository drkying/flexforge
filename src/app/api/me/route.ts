import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({
    user: user ? { id: user.id, email: user.email } : null,
    provider: config.aiProvider,
    maxUploadMb: config.maxUploadMb,
  });
}
