import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLMStream } from "@/lib/ai";
import { SYSTEM_BASE } from "@/lib/prompts";

const REVIEW_SYSTEM = `${SYSTEM_BASE}

你必须联网搜索真实用户评价，并且搜索范围仅限这三个平台：
- 大众点评 dianping.com
- 美团 meituan.com
- 小红书 xiaohongshu.com

禁止使用其他网站作为评价依据。若某个平台没有可靠结果，明确写"未找到可靠结果"，不要编造评分、人数或评价。输出结构：
## 综合口碑
## 平台评价摘要
### 大众点评
### 美团
### 小红书
## 点单参考
## 来源
每条重要结论都标注平台，并在"来源"列出可访问链接。没有来源链接的评价不要写成事实。`;

// POST /api/reviews  { restaurant, city?, image? }
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json(
      { code: "GUEST_LIMIT", error: "登录后可搜索大众点评、美团、小红书真实评价" },
      { status: 401 }
    );

  const { restaurant = "", city = "", image } = await req.json();
  if (!restaurant || typeof restaurant !== "string") {
    return NextResponse.json({ error: "请填写餐厅名称" }, { status: 400 });
  }

  const query = [restaurant, city].filter(Boolean).join(" ");
  const userText = `请搜索这家餐厅的真实评价：${query}。搜索时优先使用 site:dianping.com、site:meituan.com、site:xiaohongshu.com 分别检索，再综合总结。${
    image ? "\n菜单图片也一并提供，可用于识别招牌菜和餐厅线索，但评价必须来自网页搜索结果。" : ""
  }`;

  try {
    const { data: record, error } = await supabase
      .from("analyses")
      .insert({
        user_id: user.id,
        type: "reviews",
        title: `${restaurant}${city ? ` · ${city}` : ""}评价`,
        input: { requirement: query },
        result: { messages: [], image: image || null },
      })
      .select("id")
      .single();
    if (error) throw new Error(`保存记录失败：${error.message}`);

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const encoder = new TextEncoder();
        let result = "";
        try {
          for await (const chunk of callLLMStream(
            [
              { role: "system", content: REVIEW_SYSTEM },
              image
                ? {
                    role: "user",
                    content: [
                      { type: "text", text: userText },
                      { type: "image_url", image_url: { url: image } },
                    ],
                  }
                : { role: "user", content: userText },
            ],
            3000,
            { webSearch: true }
          )) {
            result += chunk;
            controller.enqueue(encoder.encode(chunk));
          }
          await supabase
            .from("analyses")
            .update({
              result: { messages: [{ role: "assistant", content: result }], image: image || null },
            })
            .eq("id", record.id)
            .eq("user_id", user.id);
        } catch (e) {
          const message = e instanceof Error ? e.message : "生成中断";
          controller.enqueue(encoder.encode(`\n\n生成中断：${message}`));
        } finally {
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "x-analysis-id": record.id,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "评价搜索失败" },
      { status: 500 }
    );
  }
}
