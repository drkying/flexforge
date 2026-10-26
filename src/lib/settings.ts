import { z } from "zod";
import { prisma } from "./db";
import { INTENSITY_IDS } from "./options";

/**
 * 站点设置：保存在 SiteSetting 表（单行 JSON）。
 * 数据库里没有的字段回落到环境变量默认值，因此不进后台也能用 .env 配置。
 */
const bool = (v: string | undefined, d: boolean) => (v === undefined || v === "" ? d : v === "true" || v === "1");
const int = (v: string | undefined, d: number) => {
  const n = Number(v);
  return v !== undefined && v !== "" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : d;
};

export const SettingsSchema = z.object({
  guestMode: z.boolean(),
  registrationEnabled: z.boolean(),
  emailVerificationRequired: z.boolean(),
  passwordResetEnabled: z.boolean(),
  registrationBonusCredits: z.number().int().min(0).max(100000),
  creditCostPerGeneration: z.number().int().min(0).max(10000),
  dailyQuota: z.number().int().min(0).max(100000),
  cooldownUserSeconds: z.number().int().min(0).max(86400),
  cooldownGuestSeconds: z.number().int().min(0).max(86400),
  maxUploadMb: z.number().int().min(1).max(50),
  defaultIntensity: z.enum(INTENSITY_IDS),
  qualityTierEnabled: z.boolean(),
  paymentEnabled: z.boolean(),
  promoEnabled: z.boolean(),
  promoTitle: z.string().max(60),
  promoDescription: z.string().max(200),
  promoButtonText: z.string().max(20),
  promoButtonUrl: z.string().max(500),
  /** 推广二维码在存储中的版本号（0 = 未上传），图片地址 /api/site/promo-qr?v=N */
  promoQrVersion: z.number().int().min(0),
});
export type SiteSettings = z.infer<typeof SettingsSchema>;

export function envDefaults(): SiteSettings {
  const e = process.env;
  const intensity = (INTENSITY_IDS as readonly string[]).includes(e.DEFAULT_INTENSITY ?? "")
    ? (e.DEFAULT_INTENSITY as SiteSettings["defaultIntensity"])
    : "medium";
  return {
    guestMode: bool(e.GUEST_MODE, true),
    registrationEnabled: bool(e.REGISTRATION_ENABLED, true),
    emailVerificationRequired: bool(e.EMAIL_VERIFICATION_REQUIRED, false),
    passwordResetEnabled: bool(e.PASSWORD_RESET_ENABLED, false),
    registrationBonusCredits: int(e.REGISTRATION_BONUS_CREDITS, 0),
    creditCostPerGeneration: int(e.CREDIT_COST_PER_GENERATION, 0),
    dailyQuota: int(e.DAILY_LIMIT, 20),
    cooldownUserSeconds: int(e.COOLDOWN_USER_SECONDS, 0),
    cooldownGuestSeconds: int(e.COOLDOWN_GUEST_SECONDS, 0),
    maxUploadMb: Math.max(1, int(e.MAX_UPLOAD_MB, 10)),
    defaultIntensity: intensity,
    qualityTierEnabled: bool(e.QUALITY_TIER_ENABLED, false),
    paymentEnabled: bool(e.PAYMENT_ENABLED, false),
    promoEnabled: bool(e.PROMO_ENABLED, false),
    promoTitle: e.PROMO_TITLE ?? "",
    promoDescription: e.PROMO_DESCRIPTION ?? "",
    promoButtonText: e.PROMO_BUTTON_TEXT ?? "",
    promoButtonUrl: e.PROMO_BUTTON_URL ?? "",
    promoQrVersion: 0,
  };
}

/** 读取合并后的站点设置（数据库覆盖环境变量；数据库不可用时直接用环境变量） */
export async function getSettings(): Promise<SiteSettings> {
  const base = envDefaults();
  try {
    const row = await prisma.siteSetting.findUnique({ where: { id: 1 } });
    if (!row || typeof row.data !== "object" || row.data === null) return base;
    const merged = { ...base, ...(row.data as Record<string, unknown>) };
    const parsed = SettingsSchema.safeParse(merged);
    return parsed.success ? parsed.data : base;
  } catch {
    return base;
  }
}

export async function saveSettings(patch: Partial<SiteSettings>) {
  const current = await getSettings();
  const next = SettingsSchema.parse({ ...current, ...patch });
  await prisma.siteSetting.upsert({ where: { id: 1 }, create: { id: 1, data: next }, update: { data: next } });
  return next;
}

/** 是否配置了 SMTP（邮箱验证 / 找回密码邮件需要；当前版本只做开关，不发送邮件） */
export const smtpConfigured = () => Boolean(process.env.SMTP_HOST);

/** HD 档位消耗的积分倍数 */
export const HD_COST_MULTIPLIER = 2;

export function costFor(s: SiteSettings, quality: "standard" | "hd") {
  return s.creditCostPerGeneration * (quality === "hd" && s.qualityTierEnabled ? HD_COST_MULTIPLIER : 1);
}

/** 前端可见的设置子集 */
export function publicSettings(s: SiteSettings) {
  return {
    guestMode: s.guestMode,
    registrationEnabled: s.registrationEnabled,
    passwordResetEnabled: s.passwordResetEnabled,
    registrationBonusCredits: s.registrationBonusCredits,
    creditCostPerGeneration: s.creditCostPerGeneration,
    hdCostMultiplier: HD_COST_MULTIPLIER,
    dailyQuota: s.dailyQuota,
    maxUploadMb: s.maxUploadMb,
    defaultIntensity: s.defaultIntensity,
    qualityTierEnabled: s.qualityTierEnabled,
    paymentEnabled: s.paymentEnabled,
    promo: s.promoEnabled
      ? {
          title: s.promoTitle,
          description: s.promoDescription,
          buttonText: s.promoButtonText,
          buttonUrl: s.promoButtonUrl,
          qrUrl: s.promoQrVersion ? `/api/site/promo-qr?v=${s.promoQrVersion}` : null,
        }
      : null,
  };
}
export type PublicSettings = ReturnType<typeof publicSettings>;
export const PROMO_QR_KEY = "site/promo-qr.png";
