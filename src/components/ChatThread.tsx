"use client";

import { useState } from "react";
import ChatMessages, { type ChatMessage } from "./ChatMessages";
import { Send, Loader2 } from "lucide-react";

export default function ChatThread({
  analysisId,
  requirement,
  image,
  initialText,
  placeholder,
}: {
  analysisId: string | null;
  requirement: string;
  image: string | null;
  initialText: string;
  placeholder: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: initialText },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function send() {
    const msg = input.trim();
    if (!msg || loading) return;
    const next = [...messages, { role: "user" as const, content: msg }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId, requirement, messages: next, image }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "对话失败");
      setMessages([...next, { role: "assistant", content: data.result }]);
    } catch (e) {
      alert(e instanceof Error ? e.message : "对话失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <ChatMessages messages={messages} />
      {loading && (
        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <Loader2 className="w-4 h-4 animate-spin" /> 思考中...
        </div>
      )}
      <div className="flex gap-2 sticky bottom-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={placeholder}
          className="flex-1 border border-[var(--line)] bg-[var(--surface)] rounded-full px-4 py-2.5 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)]"
        />
        <button
          onClick={send}
          disabled={loading || !input.trim()}
          className="w-10 h-10 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white disabled:opacity-40 flex items-center justify-center shrink-0"
          title="发送"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
