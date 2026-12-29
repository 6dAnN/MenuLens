"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { toDataURL } from "qrcode";
import CopyButton from "./CopyButton";
import { Check, Loader2, Pencil, QrCode, Users } from "lucide-react";

type VoteRow = {
  dish: string;
  votes: number;
  voters: string[];
};

export default function ShareVotePanel({
  token,
  candidates,
}: {
  token: string;
  candidates: string[];
}) {
  const [votes, setVotes] = useState<VoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [votingDish, setVotingDish] = useState<string | null>(null);
  const [voterName, setVoterName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [qrUrl, setQrUrl] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await fetch(`/api/share-votes?token=${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "读取投票失败");
      setVotes(data.votes || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "读取投票失败");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVoterName(localStorage.getItem("ml-voter-name") || "");
      setShareUrl(window.location.href);
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!shareUrl) return;
    let active = true;
    toDataURL(shareUrl, {
      width: 220,
      margin: 1,
      color: { dark: "#3a2a20", light: "#fffdf8" },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [shareUrl]);

  const voteMap = useMemo(() => new Map(votes.map((vote) => [vote.dish, vote])), [votes]);
  const dishes = useMemo(() => {
    const extras = votes.map((vote) => vote.dish).filter((dish) => !candidates.includes(dish));
    return [...candidates, ...extras];
  }, [candidates, votes]);
  const totalVotes = votes.reduce((sum, vote) => sum + Number(vote.votes || 0), 0);

  function saveName() {
    const name = voterName.trim().slice(0, 30);
    setVoterName(name);
    if (name) localStorage.setItem("ml-voter-name", name);
    setEditingName(false);
  }

  async function toggleVote(dish: string) {
    const name = voterName.trim();
    if (!name) {
      setEditingName(true);
      return;
    }
    if (votingDish) return;
    const current = voteMap.get(dish);
    const voted = !current?.voters?.includes(name);
    setVotingDish(dish);
    try {
      const res = await fetch("/api/share-votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, dish, voter: name, voted }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "投票失败");
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "投票失败");
    } finally {
      setVotingDish(null);
    }
  }

  return (
    <section className="mt-8 pt-6 border-t border-[var(--line)]">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Users className="w-4 h-4 text-[var(--accent)]" /> 聚餐投票
          </h2>
          <p className="text-xs text-[var(--muted)] mt-1">
            {totalVotes} 票 · 选择想吃的菜，再点一次可取消
          </p>
        </div>
        <div className="text-center shrink-0">
          {qrUrl ? (
            <Image
              src={qrUrl}
              alt="分享页二维码"
              width={112}
              height={112}
              unoptimized
              className="rounded-md border border-[var(--line)] bg-[var(--surface)]"
            />
          ) : (
            <div className="w-28 h-28 rounded-md border border-[var(--line)] bg-[var(--surface)] flex items-center justify-center">
              <QrCode className="w-6 h-6 text-[var(--muted)]" />
            </div>
          )}
          <p className="text-[10px] text-[var(--muted)] mt-1">扫码投票</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-4">
        {editingName || !voterName ? (
          <>
            <input
              value={voterName}
              onChange={(e) => setVoterName(e.target.value)}
              maxLength={30}
              placeholder="填写你的昵称后开始投票"
              className="flex-1 border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            />
            <button
              onClick={saveName}
              disabled={!voterName.trim()}
              className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-4 py-2.5 text-sm font-medium disabled:opacity-50"
            >
              确定
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-[var(--muted)] flex-1">
              当前投票昵称：<span className="text-[var(--ink)] font-medium">{voterName}</span>
            </p>
            <button
              onClick={() => setEditingName(true)}
              className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--accent)]"
            >
              <Pencil className="w-3.5 h-3.5" /> 修改昵称
            </button>
          </>
        )}
      </div>

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-[var(--muted)] py-4">
          <Loader2 className="w-4 h-4 animate-spin" /> 读取票数...
        </p>
      ) : error ? (
        <p className="text-sm text-[var(--accent)] py-3">{error}</p>
      ) : (
        <div className="space-y-2">
          {dishes.map((dish) => {
            const vote = voteMap.get(dish);
            const selected = Boolean(voterName && vote?.voters?.includes(voterName));
            return (
              <div
                key={dish}
                className={`border rounded-lg px-4 py-3 flex items-center gap-3 transition-colors ${
                  selected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--line)] bg-[var(--surface)]"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{dish}</p>
                  <p className="text-xs text-[var(--muted)] mt-0.5 truncate">
                    {vote?.votes || 0} 票{vote?.voters?.length ? ` · ${vote.voters.join("、")}` : ""}
                  </p>
                </div>
                <button
                  onClick={() => toggleVote(dish)}
                  disabled={votingDish === dish}
                  className={`inline-flex items-center justify-center gap-1 rounded-md px-3 py-2 text-xs font-medium shrink-0 disabled:opacity-60 ${
                    selected
                      ? "bg-[var(--accent)] text-white"
                      : "border border-[var(--line)] hover:border-[var(--accent)]"
                  }`}
                >
                  {votingDish === dish ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : selected ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : null}
                  {selected ? "已选" : "选这道"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {shareUrl && (
        <div className="mt-4 flex justify-end">
          <CopyButton text={shareUrl} />
        </div>
      )}
    </section>
  );
}
