"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error || "操作失败");
    router.push("/history");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-sm">
      <div className="card p-6">
        <div className="mb-5 flex rounded-xl bg-stone-100 p-1 text-sm dark:bg-stone-800">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 rounded-lg py-1.5 font-medium ${mode === m ? "bg-white shadow dark:bg-stone-900" : "text-stone-500"}`}
            >
              {m === "login" ? "登录" : "注册"}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-3">
          <input className="input" type="email" placeholder="邮箱" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="input" type="password" placeholder="密码（至少 8 位）" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="btn-primary w-full" disabled={loading}>
            {loading ? "请稍候…" : mode === "login" ? "登录" : "注册并保留当前作品"}
          </button>
        </form>
        <p className="mt-4 text-xs text-stone-500">
          不注册也可以直接使用；注册后，当前浏览器里已生成的作品会自动归入你的账号。
        </p>
      </div>
    </div>
  );
}
