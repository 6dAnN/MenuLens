"use client";

import { useState } from "react";
import ImageUpload from "./ImageUpload";
import ResultView from "./ResultView";
import ChatBox from "./ChatBox";
import { ScanSearch, Loader2 } from "lucide-react";

export default function MenuAnalyzer() {
  const [image, setImage] = useState<string | null>(null);
  const [people, setPeople] = useState("2");
  const [budget, setBudget] = useState("");
  const [taste, setTaste] = useState("");
  const [result, setResult] = useState("");
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function analyze() {
    if (!image || loading) return;
    setLoading(true);
    setResult("");
    try {
      const requirement = `${people} 人就餐${budget ? `，预算 ${budget} 元` : ""}${taste ? `，口味偏好：${taste}` : ""}`;
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "menu", image, requirement }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "识别失败");
      setResult(data.result);
      setAnalysisId(data.id || null);
    } catch (e) {
      alert(e instanceof Error ? e.message : "识别失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <ImageUpload image={image} onChange={setImage} hint="上传菜单照片、截图或扫描件" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="text-sm">
          <span className="block text-[var(--muted)] mb-1">就餐人数</span>
          <input
            type="number" min={1} value={people}
            onChange={(e) => setPeople(e.target.value)}
            className="w-full border border-[var(--line)] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          />
        </label>
        <label className="text-sm">
          <span className="block text-[var(--muted)] mb-1">总预算（元，可留空）</span>
          <input
            type="number" min={0} value={budget} placeholder="不限"
            onChange={(e) => setBudget(e.target.value)}
            className="w-full border border-[var(--line)] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          />
        </label>
        <label className="text-sm">
          <span className="block text-[var(--muted)] mb-1">口味偏好（可留空）</span>
          <input
            value={taste} placeholder="如：微辣、清淡"
            onChange={(e) => setTaste(e.target.value)}
            className="w-full border border-[var(--line)] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          />
        </label>
      </div>
      <button
        onClick={analyze}
        disabled={!image || loading}
        className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-5 py-2.5 text-sm font-medium flex items-center gap-2 disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanSearch className="w-4 h-4" />}
        {loading ? "识别中..." : "识别并生成点单方案"}
      </button>
      {result && (
        <>
          <ResultView text={result} />
          <ChatBox
            analysisId={analysisId}
            context={result}
            image={image}
            placeholder="继续调整需求，例如：不吃香菜、少辣、预算降到 150"
            onResult={setResult}
          />
        </>
      )}
    </div>
  );
}
