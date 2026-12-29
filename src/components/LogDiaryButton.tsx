"use client";

import { useState } from "react";
import { CalendarCheck2, Check, Loader2 } from "lucide-react";

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export default function LogDiaryButton({ analysisId }: { analysisId: string | null }) {
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");

  if (!analysisId) return null;

  async function logToday() {
    if (state !== "idle") return;
    setState("saving");
    try {
      const res = await fetch("/api/diary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId, entryDate: todayKey() }),
      });
      const data = await res.json();
      if (res.status === 401) {
        window.dispatchEvent(new Event("ml:auth-required"));
        setState("idle");
        return;
      }
      if (!res.ok) throw new Error(data.error || "记录失败");
      setState("saved");
    } catch (e) {
      alert(e instanceof Error ? e.message : "记录失败");
      setState("idle");
    }
  }

  return (
    <button
      onClick={logToday}
      disabled={state !== "idle"}
      className="inline-flex items-center gap-1.5 border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] rounded-md px-3 py-2 text-xs font-medium disabled:opacity-60"
      title="把识别结果记入今日摄入"
    >
      {state === "saving" ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : state === "saved" ? (
        <Check className="w-3.5 h-3.5 text-[var(--good)]" />
      ) : (
        <CalendarCheck2 className="w-3.5 h-3.5 text-[var(--accent)]" />
      )}
      {state === "saving" ? "记录中..." : state === "saved" ? "已记入今天" : "记入今日摄入"}
    </button>
  );
}
