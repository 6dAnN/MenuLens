"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import MenuAnalyzer from "./MenuAnalyzer";
import DishAnalyzer from "./DishAnalyzer";
import RecipeAssistant from "./RecipeAssistant";
import DiaryPanel from "./DiaryPanel";
import HistoryPanel from "./HistoryPanel";
import InsightsPanel from "./InsightsPanel";
import { CalendarDays, Menu, Camera, ChefHat, PieChart, History, LogOut, LogIn, X, UserPlus } from "lucide-react";
import Logo from "./Logo";
import FloatingAssistant from "./FloatingAssistant";
import { PwaInstallButton } from "./Pwa";

const TABS = [
  { id: "diary", label: "饮食日记", icon: CalendarDays, desc: "用日历记录每日摄入，拍照识菜后可一键记入今日热量" },
  { id: "menu", label: "菜单点单", icon: Menu, desc: "上传菜单，生成点单方案、翻译菜单，并搜索真实评价" },
  { id: "dish", label: "拍照识菜", icon: Camera, desc: "上传菜品照片，识别菜系、食材、做法并追问" },
  { id: "recipe", label: "菜谱助手", icon: ChefHat, desc: "告诉我你有什么食材，生成个性化菜谱" },
  { id: "insights", label: "饮食洞察", icon: PieChart, desc: "基于最近记录，整理饮食偏好、忌口提醒和下一餐建议" },
  { id: "history", label: "历史记录", icon: History, desc: "查看你之前的识别与生成记录" },
] as const;

export default function AppShell({ email }: { email: string | null }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("diary");
  const [authRequired, setAuthRequired] = useState(false);
  const router = useRouter();

  useEffect(() => {
    function requireAuth() {
      setAuthRequired(true);
    }
    window.addEventListener("ml:auth-required", requireAuth);
    return () => window.removeEventListener("ml:auth-required", requireAuth);
  }, []);

  async function logout() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const active = TABS.find((t) => t.id === tab)!;

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Logo size={32} />
            <span className="font-bold">MenuLens</span>
          </div>
          <div className="flex items-center gap-3">
            <PwaInstallButton />
            {email ? (
              <>
                <span className="text-xs text-[var(--muted)] hidden sm:inline">{email}</span>
                <button onClick={logout} className="text-[var(--muted)] hover:text-[var(--ink)]" title="退出登录">
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => router.push("/login")}
                className="flex items-center gap-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-3 py-1.5 text-xs font-medium"
              >
                <LogIn className="w-3.5 h-3.5" /> 登录
              </button>
            )}
          </div>
        </div>
        <nav className="max-w-3xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-sm border-b-2 whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? "tab-active border-[var(--accent)]"
                    : "border-transparent text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6">
        <p className="text-sm text-[var(--muted)] mb-5">{active.desc}</p>
        {tab === "diary" && <DiaryPanel isGuest={!email} />}
        {tab === "menu" && <MenuAnalyzer />}
        {tab === "dish" && <DishAnalyzer />}
        {tab === "recipe" && <RecipeAssistant />}
        {tab === "insights" && <InsightsPanel isGuest={!email} cacheKey={email || "guest"} />}
        {tab === "history" && <HistoryPanel isGuest={!email} />}
      </main>
      <FloatingAssistant />
      {authRequired && (
        <div className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center sm:p-4 z-[60]" onClick={() => setAuthRequired(false)}>
          <div className="bg-[var(--bg)] rounded-t-2xl sm:rounded-lg max-w-sm w-full p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h2 className="text-base font-semibold">登录后继续使用</h2>
                <p className="text-sm text-[var(--muted)] mt-1">邮箱验证码登录后，可继续识别、追问，并保存历史记录。</p>
              </div>
              <button onClick={() => setAuthRequired(false)} className="text-[var(--muted)] hover:text-[var(--ink)] shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>
            <button
              onClick={() => router.push("/login")}
              className="w-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-4 py-2.5 text-sm font-medium flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" /> 使用邮箱验证码登录
            </button>
          </div>
        </div>
      )}
    </div>
  );
}


