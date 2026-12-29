"use client";

import { useState } from "react";
import ChatMessages, { type ChatMessage } from "./ChatMessages";
import { streamPost } from "@/lib/stream";
import { X, Send, Loader2 } from "lucide-react";

const SUGGESTIONS = ["鸡胸肉怎么做好吃又嫩？", "隔夜菜到底能不能吃？", "推荐几道 15 分钟快手菜"];

export default function FloatingAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: "你好喵～我是小厨，MenuLens 的 AI 美食助手。食材、烹饪、营养、点餐搭配，都可以问我！" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function send(text?: string) {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;
    const next = [...messages, { role: "user" as const, content: msg }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      setMessages([...next, { role: "assistant", content: "" }]);
      const assistantIndex = next.length;
      await streamPost("/api/assistant", { messages: next }, (text) => {
        setMessages((prev) => {
          const copy = [...prev];
          copy[assistantIndex] = { role: "assistant", content: text };
          return copy;
        });
      });
    } catch (e) {
      setMessages([...next, { role: "assistant", content: "抱歉喵，出了点问题：" + (e instanceof Error ? e.message : "请稍后再试") }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* 悬浮按钮 */}
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-5 right-5 z-50 group"
        title="AI 美食助手"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/cat-assistant.png"
          alt="AI 美食助手"
          className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-lg transition-transform group-hover:scale-110 group-hover:-translate-y-1 animate-[float_3s_ease-in-out_infinite]"
        />
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-[var(--accent)] rounded-full border-2 border-white" />
        <style>{`@keyframes float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }`}</style>
      </button>

      {/* 对话面板 */}
      {open && (
        <div className="fixed z-50 left-0 right-0 bottom-0 sm:left-auto sm:right-5 sm:bottom-24 sm:w-[380px] bg-[var(--bg)] sm:rounded-2xl rounded-t-2xl shadow-2xl border border-[var(--line)] flex flex-col h-[75vh] sm:h-[540px]">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--line)] bg-[var(--surface)] sm:rounded-t-2xl rounded-t-2xl shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/cat-assistant.png" alt="" className="w-9 h-9 object-contain" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">小厨 · AI 美食助手</p>
              <p className="text-xs text-[var(--muted)]">美食问题都可以问我</p>
            </div>
            <button onClick={() => setOpen(false)} className="text-[var(--muted)] hover:text-[var(--ink)] p-1">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <ChatMessages messages={messages} />
            {loading && (
              <div className="flex items-center gap-2 text-sm text-[var(--muted)] mt-3">
                <Loader2 className="w-4 h-4 animate-spin" /> 小厨思考中...
              </div>
            )}
          </div>

          {messages.length <= 1 && (
            <div className="px-4 pb-2 flex flex-wrap gap-2 shrink-0">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="text-xs bg-[var(--surface)] border border-[var(--line)] rounded-full px-3 py-1.5 text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="p-3 border-t border-[var(--line)] bg-[var(--surface)] sm:rounded-b-2xl shrink-0 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="问点美食相关的..."
              className="flex-1 border border-[var(--line)] bg-[var(--bg)] rounded-full px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)]"
            />
            <button
              onClick={() => send()}
              disabled={loading || !input.trim()}
              className="w-10 h-10 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white disabled:opacity-40 flex items-center justify-center shrink-0"
              title="发送"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

