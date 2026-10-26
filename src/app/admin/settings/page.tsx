import Link from "next/link";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { config } from "@/lib/config";
import { INTENSITIES } from "@/lib/options";
import { AdminLogin } from "@/components/AdminLogin";
import { HD_COST_MULTIPLIER, envDefaults, getSettings, smtpConfigured } from "@/lib/settings";
import { resetSiteSettings, saveSiteSettings } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "站点设置 · FlexForge 肌塑", robots: { index: false } };

export default async function AdminSettingsPage() {
  if (!config.adminPassword) return <p className="text-stone-500">后台未启用：请设置环境变量 ADMIN_PASSWORD。</p>;
  if (!(await isAdmin())) return <AdminLogin />;

  const [s, modes, row] = await Promise.all([
    getSettings(),
    prisma.playMode.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
    prisma.siteSetting.findUnique({ where: { id: 1 }, select: { updatedAt: true } }),
  ]);
  const env = envDefaults();
  const smtp = smtpConfigured();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-2xl font-bold">站点设置</h1>
        <Link href="/admin" className="text-sm text-brand-600 hover:underline">← 返回任务列表</Link>
        <Link href="/admin/styles" className="text-sm text-brand-600 hover:underline">风格管理</Link>
        <Link href="/admin/modes" className="text-sm text-brand-600 hover:underline">玩法与分类</Link>
        <span className="text-xs text-stone-500">
          {row ? `已保存于 ${row.updatedAt.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}` : "当前全部使用环境变量默认值"}
        </span>
      </div>

      <form action={saveSiteSettings} className="space-y-6" encType="multipart/form-data">
        <Section title="账号与访问">
          <Toggle name="guestMode" label="游客模式" desc="关闭后未注册用户不能生成（管理员不受限）" on={s.guestMode} env={env.guestMode} />
          <Toggle name="registrationEnabled" label="开放注册" desc="关闭后 /api/auth/register 返回 403" on={s.registrationEnabled} env={env.registrationEnabled} />
          <Toggle
            name="emailVerificationRequired"
            label="注册需邮箱验证"
            desc={smtp ? "已检测到 SMTP_HOST；当前版本仅保存开关，验证邮件流程尚未实现" : "未配置 SMTP（SMTP_HOST），此开关仅保存、暂不生效"}
            on={s.emailVerificationRequired}
            env={env.emailVerificationRequired}
            warn={!smtp}
          />
          <Toggle
            name="passwordResetEnabled"
            label="找回密码"
            desc="开启后登录页显示“忘记密码”入口；未配置 SMTP 时提示用户联系管理员"
            on={s.passwordResetEnabled}
            env={env.passwordResetEnabled}
          />
        </Section>

        <Section title="积分与限额">
          <Num name="registrationBonusCredits" label="注册赠送积分" value={s.registrationBonusCredits} env={env.registrationBonusCredits} />
          <Num name="creditCostPerGeneration" label="每次生成消耗积分" desc={`0 = 不使用积分；高清档位 ×${HD_COST_MULTIPLIER}；失败自动退回`} value={s.creditCostPerGeneration} env={env.creditCostPerGeneration} />
          <Num name="dailyQuota" label="每 24 小时生成次数上限" desc="0 = 不限" value={s.dailyQuota} env={env.dailyQuota} />
          <Num name="cooldownUserSeconds" label="注册用户生成冷却（秒）" value={s.cooldownUserSeconds} env={env.cooldownUserSeconds} />
          <Num name="cooldownGuestSeconds" label="游客生成冷却（秒）" value={s.cooldownGuestSeconds} env={env.cooldownGuestSeconds} />
          <Num name="maxUploadMb" label="上传大小上限（MB）" value={s.maxUploadMb} env={env.maxUploadMb} min={1} max={50} />
        </Section>

        <Section title="生成选项">
          <label className="space-y-1 text-sm">
            <span className="text-xs text-stone-500">默认肌肉强度（环境变量默认：{env.defaultIntensity}）</span>
            <select className="input" name="defaultIntensity" defaultValue={s.defaultIntensity}>
              {INTENSITIES.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
            </select>
          </label>
          <Toggle name="qualityTierEnabled" label="画质档位（标准 / 高清）" desc="开启后生成页可选高清：OpenAI 发送 quality=high，xAI 使用 2k" on={s.qualityTierEnabled} env={env.qualityTierEnabled} />
          <Toggle name="paymentEnabled" label="充值入口（占位）" desc="仅在积分栏显示“充值（即将上线）”按钮，尚未接入支付" on={s.paymentEnabled} env={env.paymentEnabled} />
        </Section>

        <Section title="玩法显示名称">
          {modes.map((m) => (
            <div key={m.id} className="grid grid-cols-[6rem_1fr_1fr] items-center gap-2 text-sm sm:col-span-2">
              <span className="text-xs text-stone-500">{m.id}{m.enabled ? "" : "（已停用）"}</span>
              <input className="input" name={`modeName_${m.id}`} defaultValue={m.name} maxLength={20} required />
              <input className="input" name={`modeNameEn_${m.id}`} defaultValue={m.nameEn ?? ""} maxLength={40} placeholder="英文名" />
            </div>
          ))}
          <p className="text-xs text-stone-500 sm:col-span-2">排序、启用与子分类请到 <Link href="/admin/modes" className="text-brand-600 hover:underline">玩法与分类</Link> 管理。</p>
        </Section>

        <Section title="生成等待页推广卡片">
          <Toggle name="promoEnabled" label="显示推广卡片" desc="生成过程中在进度动画下方展示" on={s.promoEnabled} env={env.promoEnabled} />
          <Text name="promoTitle" label="标题" value={s.promoTitle} max={60} />
          <Text name="promoDescription" label="描述" value={s.promoDescription} max={200} />
          <Text name="promoButtonText" label="按钮文字" value={s.promoButtonText} max={20} />
          <Text name="promoButtonUrl" label="按钮链接（http(s):// 或站内 /路径）" value={s.promoButtonUrl} max={500} />
          <div className="space-y-1 text-sm">
            <span className="text-xs text-stone-500">二维码图片（PNG / JPG / WebP，≤4MB，会缩放到 512px）</span>
            <div className="flex items-center gap-3">
              {s.promoQrVersion > 0 && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/site/promo-qr?v=${s.promoQrVersion}`} alt="当前二维码" className="h-16 w-16 rounded border object-contain" />
              )}
              <input type="file" name="promoQr" accept="image/png,image/jpeg,image/webp" className="text-xs" />
              {s.promoQrVersion > 0 && (
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="promoQrRemove" />移除</label>
              )}
            </div>
          </div>
        </Section>

        <div className="flex items-center gap-3">
          <button className="btn-primary px-6 py-2">保存设置</button>
          <span className="text-xs text-stone-500">每项右侧的“默认”为环境变量值；保存后以数据库为准，限制在生成接口中强制执行。</span>
        </div>
      </form>
      <form action={resetSiteSettings}>
        <button className="btn-ghost px-4 py-1.5 text-xs">恢复为环境变量默认值</button>
      </form>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-3 p-4">
      <h2 className="font-bold">{title}</h2>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Toggle({ name, label, desc, on, env, warn }: { name: string; label: string; desc?: string; on: boolean; env: boolean; warn?: boolean }) {
  return (
    <label className="flex items-start gap-2 rounded-lg border border-stone-200 p-3 text-sm dark:border-stone-800">
      <input type="checkbox" name={name} defaultChecked={on} className="mt-0.5 accent-brand-600" />
      <span>
        <span className="font-medium">{label}</span>
        <span className="ml-1 text-xs text-stone-400">默认 {env ? "开" : "关"}</span>
        {desc && <span className={`block text-xs ${warn ? "text-amber-700 dark:text-amber-400" : "text-stone-500"}`}>{desc}</span>}
      </span>
    </label>
  );
}

function Num({ name, label, desc, value, env, min = 0, max = 100000 }: { name: string; label: string; desc?: string; value: number; env: number; min?: number; max?: number }) {
  return (
    <label className="space-y-1 text-sm">
      <span className="text-xs text-stone-500">{label}（默认 {env}）</span>
      <input className="input" type="number" name={name} defaultValue={value} min={min} max={max} required />
      {desc && <span className="block text-xs text-stone-400">{desc}</span>}
    </label>
  );
}

function Text({ name, label, value, max }: { name: string; label: string; value: string; max: number }) {
  return (
    <label className="space-y-1 text-sm">
      <span className="text-xs text-stone-500">{label}</span>
      <input className="input" name={name} defaultValue={value} maxLength={max} />
    </label>
  );
}
