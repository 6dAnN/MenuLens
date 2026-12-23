"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import MenuAnalyzer from "./MenuAnalyzer";
import DishAnalyzer from "./DishAnalyzer";
import RecipeAssistant from "./RecipeAssistant";
import HistoryPanel from "./HistoryPanel";
import { UtensilsCrossed, Menu, Camera, ChefHat, History, LogOut } from "lucide-react";

const TABS = [
  { id: "menu", label: "菜单点单", icon: Menu, desc: "上传菜单，按人数、预算和口味生成点单方案" },
  { id: "dish", label: "拍照识菜", icon: Camera, desc: "上传菜品照片，识别菜系、食材、做法并追问" },
  { id: "recipe", label: "菜谱助手", icon: ChefHat, desc: "告诉我你有什么食材，生成个性化菜谱" },
  { id: "history", label: "历史记录", icon: History, desc: "查看你之前的识别与生成记录" },
] as const;

export default function AppShell({ email }: { email: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("menu");
  const router = useRouter();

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
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center">
              <UtensilsCrossed className="w-4.5 h-4.5 text-white" />
            </div>
            <span className="font-bold">MenuLens</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--muted)] hidden sm:inline">{email}</span>
            <button onClick={logout} className="text-[var(--muted)] hover:text-[var(--ink)]" title="退出登录">
              <LogOut className="w-4 h-4" />
            </button>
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
        {tab === "menu" && <MenuAnalyzer />}
        {tab === "dish" && <DishAnalyzer />}
        {tab === "recipe" && <RecipeAssistant />}
        {tab === "history" && <HistoryPanel />}
      </main>
    </div>
  );
}

