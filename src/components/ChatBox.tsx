"use client";

import { useState } from "react";
import { Send, Loader2 } from "lucide-react";

type Msg = { role: "user" | "assistant"; content: string };

export default function ChatBox({
  analysisId,
  context,
  image,
  placeholder,
  onResult,
}: {
  analysisId: string | null;
  context: string;
  image: string | null;
  placeholder: string;
  onResult: (text: string) => void;
}) {
  const [history, setHistory] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function send() {
    const message = input.trim();
    if (!message || loading) return;
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId, context, history, message, image }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "对话失败");
      setHistory([...history, { role: "user", content: message }, { role: "assistant", content: data.result }]);
      onResult(data.result);
    } catch (e) {
      alert(e instanceof Error ? e.message : "对话失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-4">
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={placeholder}
          className="flex-1 border border-[var(--line)] rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)]"
        />
        <button
          onClick={send}
          disabled={loading || !input.trim()}
          className="px-3 rounded-md bg-[var(--ink)] text-white disabled:opacity-40 flex items-center"
          title="发送"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
      <p className="text-xs text-[var(--muted)] mt-1.5">
        例如：不吃香菜 / 少辣 / 预算改成 200 / 这道菜怎么做
      </p>
    </div>
  );
}
