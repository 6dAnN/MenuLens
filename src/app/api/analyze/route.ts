import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLMStream } from "@/lib/ai";
import { SYSTEM_BASE, MENU_PROMPT, MENU_TRANSLATION_PROMPT, DISH_PROMPT } from "@/lib/prompts";

type ProfileInput = {
  people?: string;
  budget?: string;
  taste?: string;
  notes?: string;
};

// POST /api/analyze  { kind: "menu" | "dish", image: dataURL, requirement?: string, profile?: ProfileInput }
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const guest = !user;
  if (guest && req.cookies.get("ml_guest")) {
    return NextResponse.json(
      { code: "GUEST_LIMIT", error: "免费体验已用完，登录后可继续使用并保存记录" },
      { status: 401 }
    );
  }

  const { kind, image, requirement, profile, mode = "order", translationDirection = "中文菜单翻译成英文" } = await req.json();
  if (!image || typeof image !== "string") {
    return NextResponse.json({ error: "缺少图片" }, { status: 400 });
  }

  const translate = kind === "menu" && mode === "translate";
  const prompt = kind === "menu" ? (translate ? MENU_TRANSLATION_PROMPT : MENU_PROMPT) : DISH_PROMPT;
  const inputProfile: ProfileInput = profile || {};
  const people = inputProfile.people || "2";
  const budget = inputProfile.budget || "";
  const taste = inputProfile.taste || "";
  const notes = inputProfile.notes || "";
  const effectiveRequirement =
    translate
      ? `菜单翻译：${translationDirection}`
      :
    requirement ||
    [
      `${people} 人就餐`,
      budget ? `预算 ${budget} 元` : "",
      taste ? `口味偏好：${taste}` : "",
      notes ? `忌口/过敏/禁忌：${notes}` : "",
    ]
      .filter(Boolean)
      .join("，");
  const userText =
    kind === "menu" && effectiveRequirement
      ? `就餐需求：${effectiveRequirement}\n\n${prompt}`
      : prompt;

  try {
    let recordId: string | null = null;
    if (user) {
      const { data: record, error } = await supabase
        .from("analyses")
        .insert({
          user_id: user.id,
          type: kind,
          title: "正在生成结果...",
          input: { requirement: effectiveRequirement || "", mode: translate ? "translate" : "order" },
          result: { messages: [], image },
        })
        .select("id")
        .single();
      if (error) throw new Error(`保存记录失败：${error.message}`);
      recordId = record.id;
    }

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const encoder = new TextEncoder();
        let result = "";
        try {
          for await (const chunk of callLLMStream([
            {
              role: "system",
              content:
                SYSTEM_BASE +
                (!translate && notes
                  ? `\n\n用户饮食禁忌：${notes}。所有推荐必须严格避开这些食材和因素。`
                  : ""),
            },
            {
              role: "user",
              content: [
                { type: "text", text: userText },
                { type: "image_url", image_url: { url: image } },
              ],
            },
          ]) as AsyncGenerator<string>) {
            result += chunk;
            controller.enqueue(encoder.encode(chunk));
          }

          if (user) {
            const title =
              result
                .split("\n")
                .map((l) => l.trim().replace(/^#+\s*/, ""))
                .find((l) => l && !l.startsWith("-") && !l.startsWith("|"))
                ?.slice(0, 60) || (translate ? "菜单翻译" : kind === "menu" ? "菜单点单" : "拍照识菜");
            await Promise.all([
              supabase
                .from("analyses")
                .update({
                  title,
                  result: {
                    messages: [{ role: "assistant", content: result }],
                    image,
                  },
                })
                .eq("id", recordId)
                .eq("user_id", user.id),
              kind === "menu" && !translate
                ? supabase.from("profiles").upsert({
                    user_id: user.id,
                    people,
                    budget,
                    taste,
                    notes,
                    updated_at: new Date().toISOString(),
                  })
                : Promise.resolve(null),
            ]);
          }
        } catch (e) {
          const message = e instanceof Error ? e.message : "生成中断";
          controller.enqueue(encoder.encode(`\n\n生成中断：${message}`));
        } finally {
          controller.close();
        }
      },
    });

    const response = new NextResponse(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "x-analysis-id": recordId || "",
      },
    });
    if (guest) {
      response.cookies.set("ml_guest", "1", {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
    }
    return response;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "分析失败" },
      { status: 500 }
    );
  }
}



