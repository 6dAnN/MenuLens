import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { createClient } from "@/lib/supabase/server";

type AnalysisRow = {
  id: string;
  type: string;
  title: string;
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  created_at: string;
};

function shareUrl(req: NextRequest, token: string) {
  return new URL(`/share/${token}`, req.nextUrl.origin).toString();
}

// POST /api/share { analysisId } - create or reuse a read-only snapshot link
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { analysisId } = await req.json();
  if (!analysisId || typeof analysisId !== "string") {
    return NextResponse.json({ error: "缺少记录 ID" }, { status: 400 });
  }

  const { data: analysis, error: analysisError } = await supabase
    .from("analyses")
    .select("id, type, title, input, result, created_at")
    .eq("id", analysisId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (analysisError || !analysis) {
    return NextResponse.json({ error: "记录不存在或无权分享" }, { status: 404 });
  }

  const row = analysis as AnalysisRow;
  const { data: existing } = await supabase
    .from("shared_analyses")
    .select("token")
    .eq("analysis_id", row.id)
    .maybeSingle();

  if (existing?.token) {
    await supabase
      .from("shared_analyses")
      .update({
        type: row.type,
        title: row.title,
        input: row.input,
        result: row.result,
        created_at: row.created_at,
        shared_at: new Date().toISOString(),
      })
      .eq("token", existing.token);
    return NextResponse.json({ token: existing.token, url: shareUrl(req, existing.token) });
  }

  const token = randomBytes(12).toString("base64url");
  const { error } = await supabase.from("shared_analyses").insert({
    token,
    analysis_id: row.id,
    type: row.type,
    title: row.title,
    input: row.input,
    result: row.result,
    created_at: row.created_at,
  });

  if (error) {
    return NextResponse.json({ error: `创建分享失败：${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ token, url: shareUrl(req, token) });
}

// DELETE /api/share { analysisId } - revoke the public link
export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { analysisId } = await req.json();
  if (!analysisId || typeof analysisId !== "string") {
    return NextResponse.json({ error: "缺少记录 ID" }, { status: 400 });
  }

  const { data: analysis } = await supabase
    .from("analyses")
    .select("id")
    .eq("id", analysisId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!analysis) return NextResponse.json({ error: "记录不存在或无权操作" }, { status: 404 });

  const { error } = await supabase.from("shared_analyses").delete().eq("analysis_id", analysisId);
  if (error) {
    return NextResponse.json({ error: `取消分享失败：${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
