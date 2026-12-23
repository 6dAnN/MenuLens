import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLM, type ChatMessage } from "@/lib/ai";
import { SYSTEM_BASE, adjustPrompt } from "@/lib/prompts";

// POST /api/chat  { analysisId, context, history: {role,content}[], message, image? }
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { analysisId, context, history = [], message, image } = await req.json();
  if (!message) return NextResponse.json({ error: "缺少消息" }, { status: 400 });

  try {
    const messages: ChatMessage[] = [
      { role: "system", content: SYSTEM_BASE },
      { role: "user", content: adjustPrompt(context || "") },
      ...history.map((h: { role: string; content: string }) => ({
        role: h.role as "user" | "assistant",
        content: h.content,
      })),
      { role: "user", content: message },
    ];
    const result = await callLLM(messages);

    if (analysisId) {
      await supabase
        .from("analyses")
        .update({ result: { text: result, image: image || null } })
        .eq("id", analysisId)
        .eq("user_id", user.id);
    }

    return NextResponse.json({ result });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "对话失败" }, { status: 500 });
  }
}
