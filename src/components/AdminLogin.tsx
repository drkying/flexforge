"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="card mx-auto max-w-sm space-y-3 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        const res = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        });
        if (!res.ok) return setError((await res.json().catch(() => ({}))).error || "登录失败");
        router.refresh();
      }}
    >
      <h1 className="text-lg font-bold">管理后台</h1>
      <input className="input" type="password" placeholder="管理员密码" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn-primary w-full">进入后台</button>
    </form>
  );
}

export function AdminLogout() {
  const router = useRouter();
  return (
    <button
      className="btn-ghost"
      onClick={async () => {
        await fetch("/api/admin/logout", { method: "POST" });
        router.refresh();
      }}
    >
      退出后台
    </button>
  );
}
