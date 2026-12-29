"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import ChatMessages, { type ChatMessage } from "./ChatMessages";
import Markdown from "./Markdown";
import CopyButton from "./CopyButton";
import RecipePoster, { type RecipeData } from "./RecipePoster";
import { History, Menu as MenuIcon, Camera, ChefHat, Star, X, Trash2 } from "lucide-react";

type Record = {
  id: string;
  type: "menu" | "dish" | "recipe" | "reviews";
  title: string;
  input: { requirement?: string };
  result: { text?: string; messages?: ChatMessage[]; recipe?: RecipeData };
  created_at: string;
};

const TYPE_META = {
  menu: { label: "菜单点单", icon: MenuIcon },
  dish: { label: "拍照识菜", icon: Camera },
  recipe: { label: "菜谱", icon: ChefHat },
  reviews: { label: "真实评价", icon: Star },
};

export default function HistoryPanel({ isGuest }: { isGuest: boolean }) {
  const supabase = createClient();
  const [records, setRecords] = useState<Record[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Record | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    if (isGuest) return;
    (async () => {
      const { data } = await supabase
        .from("analyses")
        .select("id, type, title, input, result, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      setRecords((data as Record[]) || []);
      setLoading(false);
    })();
  }, [supabase, isGuest]);

  async function remove(id: string) {
    if (!confirm("确定删除这条记录吗？")) return;
    setDeleting(id);
    await supabase.from("analyses").delete().eq("id", id);
    setRecords((rs) => rs.filter((r) => r.id !== id));
    if (selected?.id === id) setSelected(null);
    setDeleting(null);
  }

  const stillLoading = loading && !isGuest;
  if (stillLoading) return <p className="text-sm text-[var(--muted)]">加载中...</p>;
  if (isGuest)
    return (
      <p className="text-sm text-[var(--muted)]">
        登录后这里会保存你的菜单识别、菜品问答和菜谱记录。
      </p>
    );
  if (records.length === 0)
    return <p className="text-sm text-[var(--muted)]">还没有记录。去识别一张菜单或菜品照片试试吧。</p>;

  return (
    <div className="space-y-2">
      {records.map((r) => {
        const meta = TYPE_META[r.type] || TYPE_META.menu;
        const Icon = meta.icon;
        return (
          <div
            key={r.id}
            className="w-full bg-[var(--surface)] border border-[var(--line)] rounded-lg px-4 py-3 flex items-center gap-3 hover:border-[var(--accent)] transition-colors"
          >
            <button onClick={() => setSelected(r)} className="flex items-center gap-3 min-w-0 flex-1 text-left">
              <Icon className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{r.title}</p>
                <p className="text-xs text-[var(--muted)]">
                  {meta.label} · {new Date(r.created_at).toLocaleString("zh-CN")}
                </p>
              </div>
            </button>
            <button
              onClick={() => remove(r.id)}
              disabled={deleting === r.id}
              className="text-[var(--muted)] hover:text-[var(--accent)] shrink-0 p-1"
              title="删除记录"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      })}

      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-end sm:items-center justify-center sm:p-4 z-50" onClick={() => setSelected(null)}>
          <div
            className="bg-[var(--bg)] rounded-t-2xl sm:rounded-lg max-w-2xl w-full max-h-[85vh] overflow-y-auto p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 min-w-0">
                <History className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <h3 className="font-medium truncate">{selected.title}</h3>
              </div>
              <button onClick={() => setSelected(null)} className="text-[var(--muted)] hover:text-[var(--ink)] shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>
            {selected.input?.requirement && (
              <p className="text-xs text-[var(--muted)] mb-4">需求：{selected.input.requirement}</p>
            )}
            {selected.result?.messages ? (
              <ChatMessages messages={selected.result.messages} />
            ) : selected.result?.text ? (
              <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5">
                <Markdown text={selected.result.text} />
                <div className="mt-3 pt-3 border-t border-[var(--line)]">
                  <CopyButton text={selected.result.text} />
                </div>
              </div>
            ) : null}
            {selected.result?.recipe && (
              <div className="mt-4">
                <RecipePoster data={selected.result.recipe} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
