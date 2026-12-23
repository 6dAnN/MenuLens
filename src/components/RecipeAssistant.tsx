"use client";

import { useState } from "react";
import ResultView from "./ResultView";
import { ChefHat, Loader2 } from "lucide-react";

export default function RecipeAssistant() {
  const [ingredients, setIngredients] = useState("");
  const [time, setTime] = useState("");
  const [taste, setTaste] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  async function generate() {
    if (!ingredients.trim() || loading) return;
    setLoading(true);
    setResult("");
    try {
      const res = await fetch("/api/recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients, time, taste }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "生成失败");
      setResult(data.result);
    } catch (e) {
      alert(e instanceof Error ? e.message : "生成失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="text-sm sm:col-span-3">
          <span className="block text-[var(--muted)] mb-1">现有食材</span>
          <input
            value={ingredients} placeholder="如：鸡胸肉 300g、西红柿 2 个、鸡蛋"
            onChange={(e) => setIngredients(e.target.value)}
            className="w-full border border-[var(--line)] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          />
        </label>
        <label className="text-sm">
          <span className="block text-[var(--muted)] mb-1">可用时间</span>
          <input
            value={time} placeholder="如：30 分钟"
            onChange={(e) => setTime(e.target.value)}
            className="w-full border border-[var(--line)] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="block text-[var(--muted)] mb-1">口味偏好</span>
          <input
            value={taste} placeholder="如：少油、微辣"
            onChange={(e) => setTaste(e.target.value)}
            className="w-full border border-[var(--line)] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          />
        </label>
      </div>
      <button
        onClick={generate}
        disabled={!ingredients.trim() || loading}
        className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-5 py-2.5 text-sm font-medium flex items-center gap-2 disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ChefHat className="w-4 h-4" />}
        {loading ? "生成中..." : "生成菜谱"}
      </button>
      {result && <ResultView text={result} />}
    </div>
  );
}
