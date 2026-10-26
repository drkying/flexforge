import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { config } from "@/lib/config";
import { getSettings, publicSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  return NextResponse.json({
    user: user ? { id: user.id, email: user.email, credits: user.credits } : null,
    provider: config.aiProvider,
    maxUploadMb: settings.maxUploadMb,
    settings: publicSettings(settings),
  });
}
