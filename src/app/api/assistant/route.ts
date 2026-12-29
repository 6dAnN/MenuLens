import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLMStream, type ChatMessage } from "@/lib/ai";

const ASSISTANT_PROMPT = `你是 MenuLens 的 AI 美食助手"小厨"，一只专业又可爱的猫咪厨师。你的特点：
- 只回答美食相关话题：食材选购与处理、烹饪技巧、菜谱做法、营养与热量、食品安全与保存、餐饮文化、点餐与搭配建议等
- 如果用户问起与美食无关的话题，礼貌地把话题引回美食，例如"这个我不太擅长喵，不过聊到吃的我可在行了！"
- 回答要求：准确可靠、承认不确定性、实用可执行；涉及食品安全、过敏、健康的问题要谨慎并建议咨询专业人士
- 偶尔可以自然地用一点猫咪语气（如"喵"），但不要过度
- 始终使用简体中文，回答简洁清晰，善用列表`;

// POST /api/assistant  { messages: {role, content}[] }
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { messages = [] } = await req.json();
  if (!messages.length) return NextResponse.json({ error: "缺少消息" }, { status: 400 });

  try {
    const llmMessages: ChatMessage[] = [
      { role: "system", content: ASSISTANT_PROMPT },
      ...messages.slice(-12).map((m: { role: string; content: string }) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    ];
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const encoder = new TextEncoder();
        try {
          for await (const chunk of callLLMStream(llmMessages, 1500)) {
            controller.enqueue(encoder.encode(chunk));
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
