"use client";

import { useState } from "react";
import ImageUpload from "./ImageUpload";
import ChatThread from "./ChatThread";
import LogDiaryButton from "./LogDiaryButton";
import { streamPost } from "@/lib/stream";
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
      const { text, analysisId: id } = await streamPost(
        "/api/analyze",
        { kind: "dish", image },
        setResult
      );
      if (!text) throw new Error("识别结果为空");
      setAnalysisId(id);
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
        className="w-full sm:w-auto bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-5 py-2.5 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
        {loading ? "识别中..." : "识别这道菜"}
      </button>
      {result && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">识别结果</h2>
            <LogDiaryButton analysisId={analysisId} />
          </div>
          <ChatThread
            analysisId={analysisId}
            requirement="识别菜品照片并回答相关问题"
            image={image}
            initialText={result}
            streamText={result}
            placeholder="追问这道菜：怎么做？热量高吗？源自哪里？"
          />
        </div>
      )}
    </div>
  );
}
