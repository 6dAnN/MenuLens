"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { History, Menu as MenuIcon, Camera, ChefHat, X } from "lucide-react";

type Record = {
  id: string;
  type: "menu" | "dish" | "recipe";
  title: string;
  input: { requirement?: string };
  result: { text: string };
  created_at: string;
};

const TYPE_META = {
  menu: { label: "菜单点单", icon: MenuIcon },
  dish: { label: "拍照识菜", icon: Camera },
  recipe: { label: "菜谱", icon: ChefHat },
};

export default function HistoryPanel() {
  const supabase = createClient();
  const [records, setRecords] = useState<Record[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Record | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("analyses")
        .select("id, type, title, input, result, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      setRecords((data as Record[]) || []);
      setLoading(false);
    })();
  }, [supabase]);

  if (loading) return <p className="text-sm text-[var(--muted)]">加载中...</p>;
  if (records.length === 0)
    return <p className="text-sm text-[var(--muted)]">还没有记录。去识别一张菜单或菜品照片试试吧。</p>;

  return (
    <div className="space-y-2">
      {records.map((r) => {
        const meta = TYPE_META[r.type] || TYPE_META.menu;
        const Icon = meta.icon;
        return (
          <button
            key={r.id}
            onClick={() => setSelected(r)}
            className="w-full text-left bg-[var(--surface)] border border-[var(--line)] rounded-lg px-4 py-3 flex items-center gap-3 hover:border-[var(--accent)] transition-colors"
          >
            <Icon className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{r.title}</p>
              <p className="text-xs text-[var(--muted)]">
                {meta.label} · {new Date(r.created_at).toLocaleString("zh-CN")}
              </p>
            </div>
          </button>
        );
      })}

      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" onClick={() => setSelected(null)}>
          <div
            className="bg-[var(--surface)] rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--accent)]" />
                <h3 className="font-medium">{selected.title}</h3>
              </div>
              <button onClick={() => setSelected(null)} className="text-[var(--muted)] hover:text-[var(--ink)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            {selected.input?.requirement && (
              <p className="text-xs text-[var(--muted)] mb-3">需求：{selected.input.requirement}</p>
            )}
            <div className="prose-result text-sm">{selected.result?.text}</div>
          </div>
        </div>
      )}
    </div>
  );
}
