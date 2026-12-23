"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { UtensilsCrossed, Mail, KeyRound, Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  useEffect(() => {
    if (!configured) return;
    const supabase = createClient();
    // 跨浏览器打开魔法链接时 PKCE 校验失败，Supabase 会退回隐式流程把令牌放在 URL hash 里，需要手动建立会话
    if (window.location.hash.includes("access_token")) {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const access_token = params.get("access_token");
      const refresh_token = params.get("refresh_token") || "";
      if (access_token) {
        supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
          if (!error) router.replace("/");
        });
      }
    }
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") router.replace("/");
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/");
    });
    return () => subscription.unsubscribe();
  }, [router, configured]);

  if (!configured) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--line)] rounded-lg p-6">
          <h1 className="text-lg font-bold mb-3">还差一步：连接 Supabase</h1>
          <ol className="text-sm space-y-2 list-decimal list-inside text-[var(--ink)]">
            <li>到 <span className="font-medium">supabase.com</span> 免费创建一个项目（约 1 分钟）</li>
            <li>在项目设置 Settings → API 里复制 Project URL 和 anon public key</li>
            <li>填入项目根目录的 .env.local，重启开发服务器</li>
            <li>在 Supabase SQL Editor 执行 supabase/schema.sql 建表</li>
          </ol>
          <p className="text-xs text-[var(--muted)] mt-4">详细步骤见项目里的 README.md</p>
        </div>
      </div>
    );
  }

  async function sendCode() {
    if (!email.includes("@")) return setError("请输入有效的邮箱地址");
    setLoading(true);
    setError("");
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setLoading(false);
    if (error) return setError(error.message);
    setStep("code");
  }

  async function verify() {
    if (code.length < 4) return setError("请输入邮箱收到的验证码");
    setLoading(true);
    setError("");
    const { error } = await createClient().auth.verifyOtp({ email, token: code, type: "email" });
    if (error) {
      setLoading(false);
      return setError("验证码错误或已过期，请重试");
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-11 h-11 rounded-xl bg-[var(--accent)] flex items-center justify-center">
            <UtensilsCrossed className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold">MenuLens</h1>
            <p className="text-sm text-[var(--muted)]">你的 AI 美食助手</p>
          </div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-6 space-y-4">
          {step === "email" ? (
            <>
              <label className="block text-sm font-medium">邮箱地址</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendCode()}
                  placeholder="you@example.com"
                  className="w-full border border-[var(--line)] rounded-md pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)]"
                />
              </div>
              <button
                onClick={sendCode}
                disabled={loading}
                className="w-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md py-2.5 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                发送验证码
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-[var(--muted)]">
                验证码已发送至 <span className="font-medium text-[var(--ink)]">{email}</span>，请查收邮件（含垃圾邮件文件夹）。也可以直接点邮件里的 Sign in 链接登录。
              </p>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input
                  type="text"
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value.trim())}
                  onKeyDown={(e) => e.key === "Enter" && verify()}
                  placeholder="6 位验证码"
                  className="w-full border border-[var(--line)] rounded-md pl-9 pr-3 py-2.5 text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)]"
                />
              </div>
              <button
                onClick={verify}
                disabled={loading}
                className="w-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md py-2.5 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                登录
              </button>
              <button onClick={() => setStep("email")} className="w-full text-sm text-[var(--muted)] hover:text-[var(--ink)]">
                换个邮箱 / 重新发送
              </button>
            </>
          )}
          {error && <p className="text-sm text-[var(--accent)]">{error}</p>}
        </div>
      </div>
    </div>
  );
}

