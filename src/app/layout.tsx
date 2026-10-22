import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { getCurrentUser } from "@/lib/session";
import { LogoutButton } from "@/components/LogoutButton";

export const metadata: Metadata = {
  title: "FlexForge 肌塑 · AI 身材重塑",
  description: "上传一张照片，AI 只重塑身材线条，脸和背景保持原样。",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafaf9" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a09" },
  ],
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="min-h-screen">
        <header className="sticky top-0 z-20 border-b border-stone-200/70 bg-stone-50/80 backdrop-blur dark:border-stone-800/70 dark:bg-stone-950/80">
          <nav className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:gap-6">
            <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
              <Logo />
              <span className="hidden sm:inline">FlexForge</span>
              <span className="text-brand-600">肌塑</span>
            </Link>
            <div className="flex items-center gap-3 overflow-x-auto whitespace-nowrap text-sm text-stone-600 sm:gap-4 dark:text-stone-300">
              <Link href="/" className="hover:text-brand-600">开始生成</Link>
              <Link href="/inspiration" className="hover:text-brand-600">灵感广场</Link>
              <Link href="/showcase" className="hover:text-brand-600">效果</Link>
              <Link href="/history" className="hover:text-brand-600">我的作品</Link>
            </div>
            <div className="ml-auto flex items-center gap-3 text-sm">
              {user?.email ? (
                <>
                  <span className="hidden text-stone-500 sm:inline">{user.email}</span>
                  <LogoutButton />
                </>
              ) : (
                <Link href="/login" className="btn-ghost">登录 / 注册</Link>
              )}
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-xs text-stone-500">
          <p>
            生成结果仅供娱乐与健身目标参考。请只上传本人或已获授权的成年人照片，禁止用于冒充、诽谤或其他违法用途。
          </p>
        </footer>
      </body>
    </html>
  );
}

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-brand-600" />
      <path d="M7 13h3v6H7zM22 13h3v6h-3zM10 11h3v10h-3zM19 11h3v10h-3zM13 15h6v2h-6z" fill="#fff" />
    </svg>
  );
}
