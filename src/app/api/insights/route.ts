import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLM } from "@/lib/ai";

type AnalysisRow = {
  type: "menu" | "dish" | "recipe" | "reviews";
  title: string;
  input: { requirement?: string };
  result: {
    text?: string;
    messages?: { role?: string; content?: string }[];
    recipe?: { name?: string; ingredients?: string[] };
  };
  created_at: string;
};

type Insight = {
  summary: string;
  preferences: string[];
  watchouts: string[];
  suggestions: string[];
  nextMeal: string;
  confidence: "low" | "medium" | "high";
};

function truncate(text: string, max = 420) {
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}

function resultText(row: AnalysisRow) {
  if (typeof row.result?.text === "string") return truncate(row.result.text);
  if (Array.isArray(row.result?.messages)) {
    return truncate(
      row.result.messages
        .filter((m) => m.role === "assistant" && typeof m.content === "string")
        .map((m) => m.content || "")
        .join("\n")
    );
  }
  if (row.result?.recipe) {
    return truncate(
      `${row.result.recipe.name || ""} ${(row.result.recipe.ingredients || []).join("、")}`
    );
  }
  return "";
}

function parseInsight(text: string): Insight | null {
  try {
    const cleaned = text.replace(/```(?:json)?/g, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    const data = JSON.parse(cleaned.slice(start, end + 1));
    const list = (value: unknown, max: number) =>
      Array.isArray(value) ? value.map(String).filter(Boolean).slice(0, max) : [];
    const confidence = ["low", "medium", "high"].includes(data.confidence)
      ? data.confidence
      : "medium";
    return {
      summary: String(data.summary || "").trim(),
      preferences: list(data.preferences, 5),
      watchouts: list(data.watchouts, 4),
      suggestions: list(data.suggestions, 5),
      nextMeal: String(data.nextMeal || "").trim(),
      confidence,
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { data, error } = await supabase
    .from("analyses")
    .select("type, title, input, result, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: `读取历史失败：${error.message}` }, { status: 500 });
  }

  const records = (data || []) as AnalysisRow[];
  const stats = {
    total: records.length,
    menu: records.filter((r) => r.type === "menu").length,
    dish: records.filter((r) => r.type === "dish").length,
    recipe: records.filter((r) => r.type === "recipe").length,
    reviews: records.filter((r) => r.type === "reviews").length,
  };

  if (records.length === 0) {
    return NextResponse.json({ empty: true, stats });
  }

  const digest = records
    .slice(0, 35)
    .map((row, index) => {
      const requirement =
        typeof row.input?.requirement === "string" ? truncate(row.input.requirement, 160) : "";
      return [
        `${index + 1}. 类型：${row.type}`,
        `日期：${row.created_at}`,
        `标题：${truncate(row.title, 100)}`,
        requirement ? `需求：${requirement}` : "",
        `结果摘要：${resultText(row)}`,
      ]
        .filter(Boolean)
        .join("；");
    })
    .join("\n");

  const prompt = `你是 MenuLens 的饮食洞察助手。请基于用户最近的产品使用记录，生成一份谨慎、可执行的饮食洞察。

规则：
- 只能基于给定记录总结，不要编造用户实际吃过的食物、体重、疾病或精确热量
- menu/dish/recipe 代表用户识别或生成过的食物内容；reviews 只代表用户搜索过餐厅口碑，不代表已经到店消费
- 优先识别反复出现的口味、菜系、食材、预算和忌口
- 涉及过敏或禁忌时，用“需要留意”表达，不做医疗诊断
- 建议必须具体，能在下一餐执行
- 只输出 JSON 对象，不要 Markdown，不要代码块

JSON 结构：
{
  "summary": "2-3 句饮食画像总结",
  "preferences": ["3-5 条稳定偏好"],
  "watchouts": ["2-4 条需要留意的点"],
  "suggestions": ["3-5 条下一餐建议"],
  "nextMeal": "一个具体的一餐搭配建议",
  "confidence": "low 或 medium 或 high"
}

用户最近记录：
${digest}`;

  try {
    let insight = parseInsight(await callLLM([{ role: "user", content: prompt }], 1800));
    if (!insight || !insight.summary) {
      insight = parseInsight(
        await callLLM(
          [
            { role: "user", content: prompt },
            { role: "user", content: "请严格只输出符合结构的 JSON 对象。" },
          ],
          1800
        )
      );
    }
    if (!insight || !insight.summary) {
      return NextResponse.json({ error: "洞察解析失败，请稍后重试" }, { status: 502 });
    }
    return NextResponse.json({ insight, stats, generatedAt: new Date().toISOString() });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "生成洞察失败" },
      { status: 500 }
    );
  }
}
