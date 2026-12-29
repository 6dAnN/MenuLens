"use client";

import { useState } from "react";
import ChatThread from "./ChatThread";
import { streamPost } from "@/lib/stream";
import { Search, Loader2 } from "lucide-react";

export default function ReviewSearch({ image }: { image: string | null }) {
  const [restaurant, setRestaurant] = useState("");
  const [city, setCity] = useState("");
  const [result, setResult] = useState("");
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function search() {
    if (!restaurant.trim() || loading) return;
    setLoading(true);
    setResult("");
    try {
      const { text, analysisId: id } = await streamPost(
        "/api/reviews",
        { restaurant: restaurant.trim(), city: city.trim(), image },
        setResult
      );
      if (!text) throw new Error("没有搜到可靠评价");
      setAnalysisId(id);
    } catch (e) {
      alert(e instanceof Error ? e.message : "评价搜索失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Search className="w-4 h-4 text-[var(--accent)]" />
        <h3 className="text-sm font-semibold">真实评价</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr_auto] gap-3 items-end">
        <label className="text-sm">
          <span className="block text-[var(--muted)] mb-1">餐厅名称</span>
          <input
            value={restaurant}
            onChange={(e) => setRestaurant(e.target.value)}
            placeholder="如：全聚德"
            className="w-full border border-[var(--line)] bg-[var(--bg)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          />
        </label>
        <label className="text-sm">
          <span className="block text-[var(--muted)] mb-1">城市（可留空）</span>
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="如：北京"
            className="w-full border border-[var(--line)] bg-[var(--bg)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          />
        </label>
        <button
          onClick={search}
          disabled={!restaurant.trim() || loading}
          className="h-[42px] px-4 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          {loading ? "Agent 抓取中..." : "搜评价"}
        </button>
      </div>
      <p className="text-xs text-[var(--muted)]">
        Agent 会自动抓取大众点评、美团、小红书的网页正文，并附真实来源链接。
      </p>
      {result && (
        <ChatThread
          analysisId={analysisId}
          requirement={`真实评价：${restaurant}${city ? `，${city}` : ""}，来源限定大众点评、美团、小红书`}
          image={null}
          initialText={result}
          streamText={result}
          placeholder="继续追问：这家店适合带小孩吗？哪道菜最容易被吐槽？"
        />
      )}
    </section>
  );
}
