export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
};

export type LLMOptions = {
  webSearch?: boolean;
};

export type WebCitation = {
  url: string;
  title: string;
  content: string;
};

export async function callLLM(
  messages: ChatMessage[],
  maxTokens = 3000,
  options: LLMOptions = {}
): Promise<string> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
      "X-Title": "MenuLens",
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || "qwen/qwen3-vl-8b-instruct",
      messages,
      max_tokens: maxTokens,
      temperature: 0.4,
      ...(options.webSearch ? { plugins: [{ id: "web", search: { max_results: 8 } }] } : {}),
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`LLM request failed (${res.status}): ${err.slice(0, 300)}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

export async function* callLLMStream(
  messages: ChatMessage[],
  maxTokens = 3000,
  options: LLMOptions = {}
): AsyncGenerator<string> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
      "X-Title": "MenuLens",
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || "qwen/qwen3-vl-8b-instruct",
      messages,
      max_tokens: maxTokens,
      temperature: 0.4,
      stream: true,
      ...(options.webSearch ? { plugins: [{ id: "web", search: { max_results: 8 } }] } : {}),
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`LLM request failed (${res.status}): ${err.slice(0, 300)}`);
  }
  if (!res.body) throw new Error("LLM stream unavailable");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIndex: number;
    while ((newlineIndex = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content;
        if (typeof content === "string" && content) yield content;
      } catch {
        // Ignore keep-alive comments and malformed partial frames.
      }
    }
  }
}

export async function searchWeb(query: string, maxResults = 5): Promise<WebCitation[]> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
      "X-Title": "MenuLens",
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || "qwen/qwen3-vl-8b-instruct",
      messages: [{ role: "user", content: query }],
      max_tokens: 1,
      plugins: [{ id: "web", search: { max_results: maxResults } }],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Web search failed (${res.status}): ${err.slice(0, 300)}`);
  }
  const data = await res.json();
  const annotations = data.choices?.[0]?.message?.annotations || [];
  return annotations
    .map((a: { url_citation?: { url?: string; title?: string; content?: string } }) => ({
      url: a.url_citation?.url || "",
      title: a.url_citation?.title || "",
      content: a.url_citation?.content || "",
    }))
    .filter((c: WebCitation) => c.url && c.title);
}
