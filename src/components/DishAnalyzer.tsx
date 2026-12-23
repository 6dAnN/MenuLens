"use client";

import { useState } from "react";
import ImageUpload from "./ImageUpload";
import ResultView from "./ResultView";
import ChatBox from "./ChatBox";
import { Camera, Loader2 } from "lucide-react";

export default function DishAnalyzer() {
  const [image, setImage] = useState<string | null>(null);
  const [result, setResult] = useState("");
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function analyze() {
    if (!image || loading) return;
    setLoading(true);
    setResult("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "dish", image }),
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
      <ImageUpload image={image} onChange={setImage} hint="拍一张菜品照片上传" />
      <button
        onClick={analyze}
        disabled={!image || loading}
        className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-5 py-2.5 text-sm font-medium flex items-center gap-2 disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
        {loading ? "识别中..." : "识别这道菜"}
      </button>
      {result && (
        <>
          <ResultView text={result} />
          <ChatBox
            analysisId={analysisId}
            context={result}
            image={image}
            placeholder="追问这道菜，例如：怎么做？热量高吗？源自哪里？"
            onResult={setResult}
          />
        </>
      )}
    </div>
  );
}
