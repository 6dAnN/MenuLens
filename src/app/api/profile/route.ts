import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { data } = await supabase
    .from("profiles")
    .select("people, budget, taste, notes")
    .eq("user_id", user.id)
    .maybeSingle();

  return NextResponse.json(data || { people: "2", budget: "", taste: "", notes: "" });
}
