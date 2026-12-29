import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// POST /api/feedback  { analysisId, original, correction }
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "登录后可提交纠错" }, { status: 401 });

  const { analysisId, original, correction } = await req.json();
  if (!analysisId || !correction?.trim()) {
    return NextResponse.json({ error: "请填写纠错内容" }, { status: 400 });
  }

  const { data: analysis } = await supabase
    .from("analyses")
    .select("id")
    .eq("id", analysisId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!analysis) return NextResponse.json({ error: "记录不存在" }, { status: 404 });

  const { error } = await supabase.from("feedback").insert({
    analysis_id: analysisId,
    user_id: user.id,
    original: original || "",
    correction: correction.trim(),
  });
  if (error) {
    return NextResponse.json({ error: `提交失败：${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
