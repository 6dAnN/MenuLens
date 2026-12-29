"use client";

import { useState } from "react";
import { Check, Link2Off, Loader2, Share2 } from "lucide-react";

type ShareState = "idle" | "loading" | "shared" | "revoking";

export default function ShareAnalysisButton({
  analysisId,
  title,
}: {
  analysisId: string | null;
  title: string;
}) {
  const [state, setState] = useState<ShareState>("idle");
  const [url, setUrl] = useState("");

  if (!analysisId) return null;

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      return true;
    } catch {
      return false;
    }
  }

  async function share() {
    if (state === "loading" || state === "revoking") return;
    setState("loading");
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "创建分享失败");
      setUrl(data.url);

      const nav = navigator as Navigator & {
        share?: (data: { title: string; text: string; url: string }) => Promise<void>;
      };
      if (nav.share) {
        try {
          await nav.share({ title, text: "看看这份 MenuLens 点单方案", url: data.url });
        } catch {
          await copyLink(data.url);
        }
      } else {
        await copyLink(data.url);
      }
      setState("shared");
    } catch (e) {
      alert(e instanceof Error ? e.message : "创建分享失败");
      setState("idle");
    }
  }

  async function revoke() {
    if (state !== "shared") return;
    setState("revoking");
    try {
      const res = await fetch("/api/share", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "取消分享失败");
      setUrl("");
      setState("idle");
    } catch (e) {
      alert(e instanceof Error ? e.message : "取消分享失败");
      setState("shared");
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={share}
        disabled={state === "loading" || state === "revoking"}
        className="inline-flex items-center gap-1.5 border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] text-[var(--ink)] rounded-md px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50"
        title="生成只读分享链接"
      >
        {state === "loading" ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : state === "shared" ? (
          <Check className="w-3.5 h-3.5 text-[var(--good)]" />
        ) : (
          <Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />
        )}
        {state === "loading" ? "生成中..." : state === "shared" ? "链接已就绪" : "分享方案"}
      </button>
      {state === "shared" && url && (
        <button
          onClick={revoke}
          disabled={state !== "shared"}
          className="inline-flex items-center justify-center w-8 h-8 border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] text-[var(--muted)] hover:text-[var(--accent)] rounded-md transition-colors"
          title="取消分享"
        >
          <Link2Off className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
