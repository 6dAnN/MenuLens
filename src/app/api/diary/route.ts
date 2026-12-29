import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLM } from "@/lib/ai";

type DishEstimate = {
  title: string;
  calories: number;
  note: string;
};

type AnalysisRow = {
  id: string;
  title: string;
  result: {
    text?: string;
    messages?: { role?: string; content?: string }[];
  };
};

function cleanTitle(text: string) {
  return text
    .replace(/[*_`#>\[\]]/g, "")
    .replace(/^(?:[-•]|\d+[.、])\s*/, "")
    .split(/[，,。；;]/)[0]
    .trim()
    .slice(0, 40);
}

function textFromAnalysis(row: AnalysisRow) {
  if (typeof row.result?.text === "string") return row.result.text;
  if (Array.isArray(row.result?.messages)) {
    return row.result.messages
      .filter((m) => m.role === "assistant" && typeof m.content === "string")
      .map((m) => m.content || "")
      .join("\n");
  }
  return "";
}

function parseEstimate(text: string, fallbackTitle: string): DishEstimate | null {
  const rangeMatch = text.match(
    /(\d{2,4})\s*(?:-|~|～|至|到)\s*(\d{2,4})\s*(?:千卡|大卡|kcal)/i
  );
  const singleMatch = text.match(/(\d{2,4})\s*(?:千卡|大卡|kcal)/i);
  const calories = rangeMatch
    ? Math.round((Number(rangeMatch[1]) + Number(rangeMatch[2])) / 2)
    : singleMatch
      ? Number(singleMatch[1])
      : 0;

  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const headingIndex = lines.findIndex((line) => /菜品识别/.test(line));
  const title =
    cleanTitle(
      lines
        .slice(headingIndex >= 0 ? headingIndex + 1 : 0)
        .find((line) => !line.startsWith("#") && !line.startsWith("|") && !line.startsWith("-")) ||
        fallbackTitle
    ) || cleanTitle(fallbackTitle) || "菜品";

  if (!Number.isFinite(calories) || calories <= 0 || calories > 10000) return null;
  return {
    title,
    calories,
    note: rangeMatch || singleMatch ? "AI 热量估算，来自菜品识别" : "",
  };
}

function parseAiEstimate(text: string): DishEstimate | null {
  try {
    const cleaned = text.replace(/```(?:json)?/g, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    const data = JSON.parse(cleaned.slice(start, end + 1));
    const calories = Number(data.calories);
    if (!data.title || !Number.isFinite(calories) || calories <= 0 || calories > 10000) {
      return null;
    }
    return {
      title: cleanTitle(String(data.title)) || "菜品",
      calories: Math.round(calories),
      note: String(data.note || "AI 热量估算"),
    };
  } catch {
    return null;
  }
}

async function estimateWithAI(text: string, fallbackTitle: string) {
  const local = parseEstimate(text, fallbackTitle);
  if (local) return local;
  try {
    return parseAiEstimate(
      await callLLM(
        [
          {
            role: "user",
            content: `请从下面的菜品识别结果中提取食物名称和一份的大致热量。只输出 JSON：{"title":"菜名","calories":数字,"note":"估算说明"}。如果没有明确热量，请基于识别结果谨慎估算一份的热量。\n\n${text.slice(0, 3000)}`,
          },
        ],
        500
      )
    );
  } catch {
    return null;
  }
}

function validDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const month = req.nextUrl.searchParams.get("month") || "";
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: "月份格式应为 YYYY-MM" }, { status: 400 });
  }
  const [year, monthNumber] = month.split("-").map(Number);
  const start = `${month}-01`;
  const end = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from("diary_entries")
    .select("id, analysis_id, entry_date, title, calories, note, source, created_at")
    .eq("user_id", user.id)
    .gte("entry_date", start)
    .lt("entry_date", end)
    .order("entry_date", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: `读取饮食日记失败：${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ entries: data || [] });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body = await req.json();
  const entryDate = validDate(body.entryDate)
    ? body.entryDate
    : new Date().toISOString().slice(0, 10);

  let title = typeof body.title === "string" ? cleanTitle(body.title) : "";
  let calories = Number(body.calories);
  let note = typeof body.note === "string" ? body.note.trim().slice(0, 300) : "";
  let analysisId: string | null = null;
  let source = body.source === "dish" ? "dish" : "manual";

  if (body.analysisId) {
    const { data: analysis } = await supabase
      .from("analyses")
      .select("id, title, result")
      .eq("id", String(body.analysisId))
      .eq("user_id", user.id)
      .eq("type", "dish")
      .maybeSingle();
    if (!analysis) {
      return NextResponse.json({ error: "识菜记录不存在或无权记录" }, { status: 404 });
    }

    const row = analysis as AnalysisRow;
    const estimate = await estimateWithAI(textFromAnalysis(row), row.title);
    if (!estimate) {
      return NextResponse.json(
        { error: "暂时无法估算这道菜的热量，请手动填写" },
        { status: 422 }
      );
    }
    title = title || estimate.title;
    calories = Number.isFinite(calories) && calories > 0 ? calories : estimate.calories;
    note = note || estimate.note;
    analysisId = row.id;
    source = "dish";
  }

  if (!title) return NextResponse.json({ error: "请填写食物名称" }, { status: 400 });
  if (!Number.isFinite(calories) || calories < 0 || calories > 10000) {
    return NextResponse.json({ error: "热量应为 0-10000 之间的数字" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("diary_entries")
    .insert({
      user_id: user.id,
      analysis_id: analysisId,
      entry_date: entryDate,
      title,
      calories: Math.round(calories),
      note,
      source,
    })
    .select("id, analysis_id, entry_date, title, calories, note, source, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: `写入饮食日记失败：${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ entry: data });
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { id } = await req.json();
  if (!id || typeof id !== "string") {
    return NextResponse.json({ error: "缺少记录 ID" }, { status: 400 });
  }
  const { error } = await supabase
    .from("diary_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) {
    return NextResponse.json({ error: `删除失败：${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
