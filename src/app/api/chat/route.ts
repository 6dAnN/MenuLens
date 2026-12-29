import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLMStream, type ChatMessage } from "@/lib/ai";
import { SYSTEM_BASE } from "@/lib/prompts";

// POST /api/chat  { analysisId, requirement, messages: {role,content}[], image? }
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { analysisId, requirement = "", messages = [], image } = await req.json();
  if (!messages.length) return NextResponse.json({ error: "缺少消息" }, { status: 400 });

  try {
    const llmMessages: ChatMessage[] = [
      {
        role: "system",
        content:
          SYSTEM_BASE +
          (requirement ? `\n\n用户的原始需求背景：${requirement}` : "") +
          "\n\n你正在与用户进行多轮对话。第一条助手消息是你给出的完整分析结果。请基于对话上下文回应用户的新要求或追问：如果是调整需求，请输出更新后的完整方案；如果是追问，直接回答问题。",
      },
      ...messages.map((m: { role: string; content: string }) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    ];
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const encoder = new TextEncoder();
        let result = "";
        try {
          for await (const chunk of callLLMStream(llmMessages)) {
            result += chunk;
            controller.enqueue(encoder.encode(chunk));
          }
          const allMessages = [...messages, { role: "assistant", content: result }];
          if (analysisId) {
            await supabase
              .from("analyses")
              .update({ result: { messages: allMessages, image: image || null } })
              .eq("id", analysisId)
              .eq("user_id", user.id);
          }
        } catch (e) {
          const message = e instanceof Error ? e.message : "生成中断";
          controller.enqueue(encoder.encode(`\n\n生成中断：${message}`));
        } finally {
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "对话失败" }, { status: 500 });
  }
}
