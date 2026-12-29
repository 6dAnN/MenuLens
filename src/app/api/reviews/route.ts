import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { callLLMStream, searchWeb, type WebCitation } from "@/lib/ai";
import { fetchReadablePages } from "@/lib/web";
import { SYSTEM_BASE } from "@/lib/prompts";

const REVIEW_SYSTEM = `${SYSTEM_BASE}

你是 MenuLens 的评价研究 Agent。用户会提供“平台来源”和“补充公开评价来源”。
平台来源优先来自大众点评、美团、小红书；补充来源只在平台信息不足时使用，并必须明确标注。
要求：
- 不要使用模型记忆、常识或猜测补充评分、人数、用户名或评价
- 摘录里没有的信息写"未找到可靠结果"
- 只输出结论和平台摘要，不要输出"来源"章节，系统会自动附加真实来源
- 每个平台最多 5 条要点，突出评分、好评、差评、排队、服务、价格和招牌菜
- 补充公开评价要单独说明，不要冒充大众点评 / 美团 / 小红书内容
- 最后必须给出情感倾向：好评主题、差评主题、排队/服务风险、总体倾向

输出结构：
## 综合口碑
## 大众点评
## 美团
## 小红书
## 补充公开评价
## 情感倾向
## 点单参考`;

function allowedCitation(c: WebCitation) {
  try {
    const host = new URL(c.url).hostname;
    return (
      host.endsWith(".dianping.com") ||
      host === "dianping.com" ||
      host.endsWith(".meituan.com") ||
      host === "meituan.com" ||
      host.endsWith(".xiaohongshu.com") ||
      host === "xiaohongshu.com"
    );
  } catch {
    return false;
  }
}

function relevantCitation(c: WebCitation, restaurant: string) {
  const keyword = restaurant.trim().toLowerCase();
  if (!keyword) return false;
  return `${c.title}\n${c.content}`.toLowerCase().includes(keyword);
}

function hasReviewSignal(c: WebCitation) {
  const text = `${c.title}\n${c.content}`.toLowerCase();
  return ["评价", "评论", "点评", "好吃", "难吃", "排队", "服务", "口味", "探店", "评分"].some((k) =>
    text.includes(k)
  );
}

function normalizeDianpingUrl(c: WebCitation): WebCitation {
  const match = c.url.match(/dianping\.com\/shop\/([A-Za-z0-9]+)/);
  if (!match) return c;
  return {
    ...c,
    url: `http://m.dianping.com/shop/${match[1]}?msource=applemaps`,
  };
}

function dedupeCitations(citations: WebCitation[]) {
  const seen = new Set<string>();
  return citations.filter((c) => {
    const key = c.url.split("?")[0];
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function sourceBlock(citations: WebCitation[]) {
  const grouped = {
    dianping: citations.filter((c) => new URL(c.url).hostname.includes("dianping.com")),
    meituan: citations.filter((c) => new URL(c.url).hostname.includes("meituan.com")),
    xiaohongshu: citations.filter((c) => new URL(c.url).hostname.includes("xiaohongshu.com")),
    supplement: citations.filter((c) => {
      const host = new URL(c.url).hostname;
      return !host.includes("dianping.com") && !host.includes("meituan.com") && !host.includes("xiaohongshu.com");
    }),
  };
  return [
    "\n\n## 搜索来源",
    "以下链接来自本次真实搜索结果：",
    ...(["dianping", "meituan", "xiaohongshu", "supplement"] as const).flatMap((key) => {
      const label =
        key === "dianping"
          ? "大众点评"
          : key === "meituan"
            ? "美团"
            : key === "xiaohongshu"
              ? "小红书"
              : "补充公开评价";
      return grouped[key].length
        ? [`- ${label}: ${grouped[key].map((c) => `[${c.title}](${c.url})`).join("；")}`]
        : [`- ${label}: 未找到可靠结果`];
    }),
  ].join("\n");
}

// POST /api/reviews  { restaurant, city? }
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

  const { restaurant = "", city = "" } = await req.json();
  if (!restaurant || typeof restaurant !== "string") {
    return NextResponse.json({ error: "请填写餐厅名称" }, { status: 400 });
  }

  const query = [restaurant, city].filter(Boolean).join(" ");

  try {
    const [dianping, meituan, xiaohongshu, broad, sentiment] = await Promise.all([
      searchWeb(`"${restaurant}" site:dianping.com ${city} 评价`, 6),
      searchWeb(`"${restaurant}" site:meituan.com ${city} 评价`, 6),
      searchWeb(`"${restaurant}" site:xiaohongshu.com ${city} 探店`, 6),
      searchWeb(`"${restaurant}" ${city} 评价 排队 服务`, 6),
      searchWeb(`"${restaurant}" ${city} 好评 差评 口味`, 6),
    ]);

    const platformCitations = [...dianping, ...meituan, ...xiaohongshu]
      .map(normalizeDianpingUrl)
      .filter((c) => allowedCitation(c) && relevantCitation(c, restaurant));

    const supplementCitations = [...broad, ...sentiment]
      .filter((c) => !allowedCitation(c))
      .filter((c) => relevantCitation(c, restaurant) && hasReviewSignal(c));

    const citations = dedupeCitations([...platformCitations, ...supplementCitations])
      .slice(0, 12);
    if (!citations.length) {
      return NextResponse.json(
        { error: "这三个平台没有搜到可靠结果，请确认餐厅名称和城市" },
        { status: 404 }
      );
    }

    const pages = await fetchReadablePages(citations);

    const { data: record, error } = await supabase
      .from("analyses")
      .insert({
        user_id: user.id,
        type: "reviews",
        title: `${restaurant}${city ? ` · ${city}` : ""}评价`,
        input: { requirement: query, sources: ["dianping", "meituan", "xiaohongshu"] },
        result: { messages: [] },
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
              {
                role: "user",
                content: `餐厅：${query}\n\n以下是本次搜索到的原始摘要和网页正文。平台来源优先，补充公开评价来源单独标注；不要补充外部信息：\n\n${pages
                  .map(
                    (p, i) =>
                      `### 来源${i + 1}: ${p.title}\nURL: ${p.url}\n内容：${p.content}`
                  )
                  .join("\n\n")}`,
              },
            ],
            2500
          )) {
            result += chunk;
            controller.enqueue(encoder.encode(chunk));
          }

          const sources = sourceBlock(citations);
          result += sources;
          controller.enqueue(encoder.encode(sources));
          await supabase
            .from("analyses")
            .update({ result: { messages: [{ role: "assistant", content: result }] } })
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
