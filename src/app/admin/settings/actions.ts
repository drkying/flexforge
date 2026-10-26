"use server";

import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { storage } from "@/lib/storage";
import { PROMO_QR_KEY, getSettings, saveSettings, type SiteSettings } from "@/lib/settings";

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("未登录管理后台");
}
function refresh() {
  for (const p of ["/admin/settings", "/admin/modes", "/inspiration", "/", "/login"]) revalidatePath(p);
}

const BOOL_KEYS = [
  "guestMode", "registrationEnabled", "emailVerificationRequired", "passwordResetEnabled",
  "qualityTierEnabled", "paymentEnabled", "promoEnabled",
] as const;
const INT_KEYS = [
  "registrationBonusCredits", "creditCostPerGeneration", "dailyQuota",
  "cooldownUserSeconds", "cooldownGuestSeconds", "maxUploadMb",
] as const;
const STR_KEYS = ["promoTitle", "promoDescription", "promoButtonText", "promoButtonUrl"] as const;

export async function saveSiteSettings(formData: FormData) {
  await requireAdmin();
  const patch: Partial<SiteSettings> = {};
  for (const k of BOOL_KEYS) patch[k] = formData.get(k) === "on";
  for (const k of INT_KEYS) patch[k] = Math.floor(Number(formData.get(k) ?? 0));
  for (const k of STR_KEYS) patch[k] = String(formData.get(k) ?? "").trim();
  const di = String(formData.get("defaultIntensity") ?? "medium");
  patch.defaultIntensity = di as SiteSettings["defaultIntensity"];
  if (patch.promoButtonUrl && !/^(https?:\/\/|\/)/.test(patch.promoButtonUrl)) {
    throw new Error("按钮链接需以 http(s):// 或 / 开头");
  }

  // 推广二维码：上传新图则转为 PNG（最长边 512）保存；勾选“移除”则清空
  const qr = formData.get("promoQr");
  if (formData.get("promoQrRemove") === "on") {
    await storage().delete(PROMO_QR_KEY);
    patch.promoQrVersion = 0;
  } else if (qr instanceof File && qr.size > 0) {
    if (qr.size > 4 * 1024 * 1024) throw new Error("二维码图片不能超过 4MB");
    const png = await sharp(Buffer.from(await qr.arrayBuffer()))
      .rotate()
      .resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    await storage().put(PROMO_QR_KEY, png, "image/png");
    patch.promoQrVersion = Math.max(1, (await getSettings()).promoQrVersion + 1);
  }
  await saveSettings(patch);

  // 玩法显示名称（自定义模式标签）
  const modes = await prisma.playMode.findMany({ select: { id: true } });
  for (const m of modes) {
    const name = String(formData.get(`modeName_${m.id}`) ?? "").trim().slice(0, 20);
    const nameEn = String(formData.get(`modeNameEn_${m.id}`) ?? "").trim().slice(0, 40);
    if (name) await prisma.playMode.update({ where: { id: m.id }, data: { name, nameEn: nameEn || null } });
  }
  refresh();
}

/** 删除数据库中的设置，全部恢复为环境变量默认值 */
export async function resetSiteSettings() {
  await requireAdmin();
  await prisma.siteSetting.deleteMany({});
  refresh();
}
