"use client";

import { useEffect, useState } from "react";
import ImageUpload from "./ImageUpload";
import ChatThread from "./ChatThread";
import ReviewSearch from "./ReviewSearch";
import ShareAnalysisButton from "./ShareAnalysisButton";
import { streamPost } from "@/lib/stream";
import { ScanSearch, Languages, Loader2 } from "lucide-react";

export default function MenuAnalyzer() {
  const [image, setImage] = useState<string | null>(null);
  const [mode, setMode] = useState<"order" | "translate">("order");
  const [translationDirection, setTranslationDirection] = useState("中文菜单翻译成英文");
  const [people, setPeople] = useState("2");
  const [budget, setBudget] = useState("");
  const [taste, setTaste] = useState("");
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState("");
  const [requirement, setRequirement] = useState("");
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setPeople(data.people || "2");
        setBudget(data.budget || "");
        setTaste(data.taste || "");
        setNotes(data.notes || "");
      })
      .catch(() => {});
  }, []);

  async function analyze() {
    if (!image || loading) return;
    setLoading(true);
    setResult("");
    try {
      const req =
        mode === "translate"
          ? `菜单翻译：${translationDirection}`
          : `${people} 人就餐${budget ? `，预算 ${budget} 元` : ""}${taste ? `，口味偏好：${taste}` : ""}${notes ? `，忌口/过敏：${notes}` : ""}`;
      const { text, analysisId: id } = await streamPost(
        "/api/analyze",
        {
          kind: "menu",
          image,
          requirement: req,
          mode,
          translationDirection,
          profile: { people, budget, taste, notes },
        },
        setResult
      );
      if (!text) throw new Error("识别结果为空");
      setRequirement(req);
      setAnalysisId(id);
    } catch (e) {
      alert(e instanceof Error ? e.message : "识别失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <ImageUpload image={image} onChange={setImage} hint="上传菜单照片、截图或扫描件" />
      <div className="flex p-1 bg-[var(--surface)] border border-[var(--line)] rounded-md w-full sm:w-80">
        {[
          { id: "order", label: "点单推荐", icon: ScanSearch },
          { id: "translate", label: "菜单翻译", icon: Languages },
        ].map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.id}
              onClick={() => setMode(m.id as "order" | "translate")}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm rounded transition-colors ${
                mode === m.id
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              <Icon className="w-4 h-4" /> {m.label}
            </button>
          );
        })}
      </div>
      {mode === "order" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="text-sm">
              <span className="block text-[var(--muted)] mb-1">就餐人数</span>
              <input
                type="number" min={1} value={people}
                onChange={(e) => setPeople(e.target.value)}
                className="w-full border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
              />
            </label>
            <label className="text-sm">
              <span className="block text-[var(--muted)] mb-1">总预算（元，可留空）</span>
              <input
                type="number" min={0} value={budget} placeholder="不限"
                onChange={(e) => setBudget(e.target.value)}
                className="w-full border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
              />
            </label>
            <label className="text-sm">
              <span className="block text-[var(--muted)] mb-1">口味偏好（可留空）</span>
              <input
                value={taste} placeholder="如：微辣、清淡"
                onChange={(e) => setTaste(e.target.value)}
                className="w-full border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="block text-[var(--muted)] mb-1">忌口 / 过敏 / 禁忌（可留空）</span>
            <input
              value={notes} placeholder="如：不吃香菜、花生过敏、不吃内脏"
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            />
          </label>
        </>
      ) : (
        <label className="block text-sm max-w-sm">
          <span className="block text-[var(--muted)] mb-1">翻译方向</span>
          <select
            value={translationDirection}
            onChange={(e) => setTranslationDirection(e.target.value)}
            className="w-full border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
          >
            <option>中文菜单翻译成英文</option>
            <option>英文菜单翻译成中文</option>
            <option>日文菜单翻译成中文</option>
            <option>韩文菜单翻译成中文</option>
          </select>
        </label>
      )}
      <button
        onClick={analyze}
        disabled={!image || loading}
        className="w-full sm:w-auto bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-5 py-2.5 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : mode === "order" ? <ScanSearch className="w-4 h-4" /> : <Languages className="w-4 h-4" />}
        {loading ? "识别中..." : mode === "order" ? "识别并生成点单方案" : "翻译这份菜单"}
      </button>
      {result && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">
              {mode === "order" ? "点单方案" : "菜单翻译"}
            </h2>
            <ShareAnalysisButton
              analysisId={analysisId}
              title={mode === "order" ? "MenuLens 点单方案" : "MenuLens 菜单翻译"}
            />
          </div>
          <ChatThread
            analysisId={analysisId}
            requirement={requirement}
            image={image}
            initialText={result}
            streamText={result}
            placeholder={mode === "order" ? "继续调整或追问：不吃香菜、少辣、预算降到 150..." : "继续追问：这道菜辣吗？过敏原是什么？"}
          />
        </div>
      )}
      <ReviewSearch image={image} />
    </div>
  );
}
