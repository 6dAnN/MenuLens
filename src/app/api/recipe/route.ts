import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLM } from "@/lib/ai";
import { SYSTEM_BASE, RECIPE_PROMPT } from "@/lib/prompts";

type RecipeJson = {
  name: string;
  intro: string;
  ingredients: string[];
  steps: string[];
  tips: string[];
  alternative?: string;
};

function toMarkdown(r: RecipeJson): string {
  return [
    `## ${r.name}`,
    "",
    "## 简介",
    r.intro,
    "",
    "## 食材",
    ...r.ingredients.map((i) => `- ${i}`),
    "",
    "## 步骤",
    ...r.steps.map((s, i) => `${i + 1}. ${s}`),
    "",
    "## 小贴士",
    ...r.tips.map((t) => `- ${t}`),
    ...(r.alternative ? ["", "## 备选推荐", r.alternative] : []),
  ].join("\n");
}

function parseJson(text: string): RecipeJson | null {
  try {
    const cleaned = text.replace(/```(?:json)?/g, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    const obj = JSON.parse(cleaned.slice(start, end + 1));
    if (!obj.name || !Array.isArray(obj.ingredients) || !Array.isArray(obj.steps)) return null;
    return {
      name: String(obj.name),
      intro: String(obj.intro || "家常美味，值得一试"),
      ingredients: obj.ingredients.map(String),
      steps: obj.steps.map(String),
      tips: Array.isArray(obj.tips) ? obj.tips.map(String) : [],
      alternative: obj.alternative ? String(obj.alternative) : "",
    };
  } catch {
    return null;
  }
}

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
    const messages = [
      { role: "system" as const, content: SYSTEM_BASE },
      { role: "user" as const, content: `${RECIPE_PROMPT}\n\n${requirement}` },
    ];

    let recipe = parseJson(await callLLM(messages));
    if (!recipe) {
      // 模型没按格式输出时重试一次
      recipe = parseJson(
        await callLLM([
          ...messages,
          { role: "user" as const, content: "请严格只输出 JSON 对象，不要输出其他内容。" },
        ])
      );
    }
    if (!recipe) {
      return NextResponse.json({ error: "菜谱格式解析失败，请再试一次" }, { status: 500 });
    }

    const markdown = toMarkdown(recipe);
    const { data: record } = await supabase
      .from("analyses")
      .insert({
        user_id: user.id,
        type: "recipe",
        title: `菜谱：${recipe.name}`,
        input: { requirement },
        result: { text: markdown, recipe },
      })
      .select("id")
      .single();

    return NextResponse.json({ result: markdown, recipe, id: record?.id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "生成失败" }, { status: 500 });
  }
}
