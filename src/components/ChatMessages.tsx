"use client";

import { useState } from "react";
import Markdown from "./Markdown";
import CopyButton from "./CopyButton";
import { Sparkles, MessageSquareWarning, X, Send, Loader2, Check } from "lucide-react";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export default function ChatMessages({
  messages,
  analysisId,
}: {
  messages: ChatMessage[];
  analysisId?: string | null;
}) {
  const [feedbackIndex, setFeedbackIndex] = useState<number | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackState, setFeedbackState] = useState<"idle" | "saving" | "saved">("idle");

  async function submitFeedback(index: number, original: string) {
    if (!feedbackText.trim() || feedbackState === "saving" || !analysisId) return;
    setFeedbackState("saving");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId, original, correction: feedbackText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "提交失败");
      setFeedbackState("saved");
    } catch (e) {
      alert(e instanceof Error ? e.message : "提交失败");
      setFeedbackState("idle");
    }
  }

  return (
    <div className="space-y-4">
      {messages.map((m, i) =>
        m.role === "user" ? (
          <div key={i} className="flex justify-end">
            <div className="bubble-user max-w-[85%] px-4 py-2.5 text-sm">{m.content}</div>
          </div>
        ) : (
          <div key={i} className="flex gap-2.5">
            <div className="w-7 h-7 rounded-full bg-[var(--accent-soft)] flex items-center justify-center shrink-0 mt-1">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
            </div>
            <div className="bubble-assistant max-w-[calc(100%-3rem)] px-4 py-3">
              <Markdown text={m.content} />
              <div className="mt-2 pt-2 border-t border-[var(--line)]">
                <div className="flex items-center gap-3">
                  <CopyButton text={m.content} />
                  {analysisId && (
                    <button
                      onClick={() => {
                        setFeedbackIndex(feedbackIndex === i ? null : i);
                        setFeedbackText("");
                        setFeedbackState("idle");
                      }}
                      className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--accent)] transition-colors"
                      title="纠错反馈"
                    >
                      <MessageSquareWarning className="w-3.5 h-3.5" /> 纠错
                    </button>
                  )}
                </div>
              </div>
              {analysisId && feedbackIndex === i && (
                <div className="mt-3 space-y-2">
                  {feedbackState === "saved" ? (
                    <p className="flex items-center gap-1.5 text-xs text-[var(--accent)]">
                      <Check className="w-3.5 h-3.5" /> 已收到，谢谢帮你纠错
                    </p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium">哪里识别错了？</span>
                        <button
                          onClick={() => setFeedbackIndex(null)}
                          className="text-[var(--muted)] hover:text-[var(--ink)]"
                          title="取消"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        value={feedbackText}
                        onChange={(e) => setFeedbackText(e.target.value)}
                        placeholder="例如：这道菜不是 78 元，是 68 元；菜名识别错了；推荐里出现了我过敏的花生"
                        className="w-full min-h-20 border border-[var(--line)] bg-[var(--bg)] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
                      />
                      <button
                        onClick={() => submitFeedback(i, m.content)}
                        disabled={!feedbackText.trim() || feedbackState === "saving"}
                        className="inline-flex items-center gap-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                      >
                        {feedbackState === "saving" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        提交纠错
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}
