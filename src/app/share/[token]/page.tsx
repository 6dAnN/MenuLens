import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import Logo from "@/components/Logo";
import ChatMessages, { type ChatMessage } from "@/components/ChatMessages";
import Markdown from "@/components/Markdown";
import RecipePoster, { type RecipeData } from "@/components/RecipePoster";
import ShareVotePanel from "@/components/ShareVotePanel";
import { extractVoteCandidates } from "@/lib/share";
import { Clock3, LockKeyhole, ScanSearch } from "lucide-react";

type SharedRecord = {
  token: string;
  type: string;
  title: string;
  input: { requirement?: string };
  result: {
    messages?: ChatMessage[];
    text?: string;
    recipe?: RecipeData;
  };
  created_at: string;
  shared_at: string;
};

const TYPE_LABEL: Record<string, string> = {
  menu: "菜单点单",
  dish: "拍照识菜",
  recipe: "菜谱",
  reviews: "真实评价",
};

async function SharedAnalysisContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  await connection();
  const supabase = await createClient();
  const { data } = await supabase
    .rpc("get_shared_analysis", { share_token: token })
    .maybeSingle();

  if (!data) notFound();
  const record = data as SharedRecord;
  const requirement = typeof record.input?.requirement === "string" ? record.input.requirement : "";
  const messages = Array.isArray(record.result?.messages)
    ? record.result.messages.filter(
        (m): m is ChatMessage =>
          (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string"
      )
    : [];
  const latestAssistantText =
    [...messages].reverse().find((message) => message.role === "assistant")?.content ||
    record.result?.text ||
    "";
  const voteCandidates =
    record.type === "menu" ? extractVoteCandidates(latestAssistantText, 8) : [];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo size={32} />
            <span className="font-bold">MenuLens</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
            <LockKeyhole className="w-3.5 h-3.5" /> 只读分享
          </span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 sm:py-8">
        <div className="mb-5">
          <p className="text-xs text-[var(--accent)] font-medium mb-2">
            {TYPE_LABEL[record.type] || "美食记录"}
          </p>
          <h1 className="text-2xl font-bold leading-tight">{record.title}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-[var(--muted)]">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="w-3.5 h-3.5" />
              {new Date(record.created_at).toLocaleString("zh-CN")}
            </span>
            {requirement && <span>需求：{requirement}</span>}
          </div>
        </div>

        {messages.length > 0 ? (
          <ChatMessages messages={messages} />
        ) : record.result?.text ? (
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5">
            <Markdown text={record.result.text} />
          </div>
        ) : (
          <p className="text-sm text-[var(--muted)]">这条分享暂时没有可展示内容。</p>
        )}

        {record.result?.recipe && (
          <div className="mt-5">
            <RecipePoster data={record.result.recipe} />
          </div>
        )}

        {voteCandidates.length >= 2 && (
          <ShareVotePanel token={record.token} candidates={voteCandidates} />
        )}

        <div className="mt-8 pt-5 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[var(--muted)]">
            分享内容来自 MenuLens AI 识别结果，点餐前请以餐厅实际菜单为准。
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-4 py-2 text-sm font-medium shrink-0"
          >
            <ScanSearch className="w-4 h-4" /> 识别我的菜单
          </Link>
        </div>
      </main>
    </div>
  );
}

export default function SharedAnalysisPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <SharedAnalysisContent params={params} />
    </Suspense>
  );
}
