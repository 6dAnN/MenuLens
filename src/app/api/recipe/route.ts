import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLM } from "@/lib/ai";
import { SYSTEM_BASE, RECIPE_PROMPT } from "@/lib/prompts";

// POST /api/recipe  { ingredients, time, taste }
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { ingredients, time, taste } = await req.json();
  if (!ingredients) return NextResponse.json({ error: "请填写现有食材" }, { status: 400 });

  try {
    const requirement = `现有食材：${ingredients}\n可用时间：${time || "不限"}\n口味偏好：${taste || "无特殊偏好"}`;
    const result = await callLLM([
      { role: "system", content: SYSTEM_BASE },
      { role: "user", content: `${RECIPE_PROMPT}\n\n${requirement}` },
    ]);

    const { data: record } = await supabase
      .from("analyses")
      .insert({
        user_id: user.id,
        type: "recipe",
        title: `菜谱：${ingredients.slice(0, 30)}`,
        input: { requirement },
        result: { text: result },
      })
      .select("id")
      .single();

    return NextResponse.json({ result, id: record?.id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "生成失败" }, { status: 500 });
  }
}
