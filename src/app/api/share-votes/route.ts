import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function validText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") || "";
  if (!validText(token, 80)) {
    return NextResponse.json({ error: "缺少分享 token" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_share_votes", { p_token: token });
  if (error) {
    return NextResponse.json({ error: `读取投票失败：${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ votes: data || [] });
}

export async function POST(req: NextRequest) {
  const { token, dish, voter, voted } = await req.json();
  if (!validText(token, 80)) {
    return NextResponse.json({ error: "缺少分享 token" }, { status: 400 });
  }
  if (!validText(dish, 80)) {
    return NextResponse.json({ error: "菜品名称无效" }, { status: 400 });
  }
  if (!validText(voter, 30)) {
    return NextResponse.json({ error: "请先填写 1-30 字的昵称" }, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("cast_share_vote", {
    p_token: token,
    p_dish: dish.trim(),
    p_voter: voter.trim(),
    p_voted: voted === true,
  });
  if (error) {
    return NextResponse.json({ error: `投票失败：${error.message}` }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
