"use client";

import Markdown from "./Markdown";
import CopyButton from "./CopyButton";
import { Sparkles } from "lucide-react";

export type ChatMessage = { role: "user" | "assistant"; content: string };

export default function ChatMessages({ messages }: { messages: ChatMessage[] }) {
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
                <CopyButton text={m.content} />
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
