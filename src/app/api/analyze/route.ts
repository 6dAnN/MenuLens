import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLM } from "@/lib/ai";
import { SYSTEM_BASE, MENU_PROMPT, DISH_PROMPT } from "@/lib/prompts";

// POST /api/analyze  { kind: "menu" | "dish", image: dataURL, requirement?: string }
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { kind, image, requirement } = await req.json();
  if (!image || typeof image !== "string") {
    return NextResponse.json({ error: "缺少图片" }, { status: 400 });
  }

  const prompt = kind === "menu" ? MENU_PROMPT : DISH_PROMPT;
  const userText =
    kind === "menu" && requirement
      ? `就餐需求：${requirement}\n\n${prompt}`
      : prompt;

  try {
    const result = await callLLM([
      { role: "system", content: SYSTEM_BASE },
      {
        role: "user",
        content: [
          { type: "text", text: userText },
          { type: "image_url", image_url: { url: image } },
        ],
      },
    ]);

    const { data: record } = await supabase
      .from("analyses")
      .insert({
        user_id: user.id,
        type: kind,
        title: result.split("\n").map((l: string) => l.trim().replace(/^#+\s*/, "")).find((l: string) => l && !l.startsWith("-") && !l.startsWith("|"))?.slice(0, 60) || (kind === "menu" ? "菜单点单" : "拍照识菜"),
        input: { requirement: requirement || "" },
        result: { messages: [{ role: "assistant", content: result }], image },
      })
      .select("id")
      .single();

    return NextResponse.json({ result, id: record?.id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "分析失败" }, { status: 500 });
  }
}


