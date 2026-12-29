export type ReadablePage = {
  url: string;
  title: string;
  content: string;
};

const FETCH_TIMEOUT_MS = 15_000;
const MAX_CONTENT_CHARS = 12_000;

function cleanPageText(text: string) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_CONTENT_CHARS);
}

export async function fetchReadablePage(
  url: string,
  title: string,
  fallbackContent: string
): Promise<ReadablePage> {
  try {
    const res = await fetch(`https://r.jina.ai/${url}`, {
      headers: { Accept: "text/plain" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Reader failed (${res.status})`);
    const raw = await res.text();
    const content = cleanPageText(raw);
    if (content.length < 300) throw new Error("Reader content too short");
    return { url, title, content };
  } catch {
    return {
      url,
      title,
      content: fallbackContent || "未能抓取到网页正文，仅保留搜索摘要。",
    };
  }
}

export async function fetchReadablePages(
  citations: Array<{ url: string; title: string; content: string }>
): Promise<ReadablePage[]> {
  const pages = await Promise.allSettled(
    citations.map((c) => fetchReadablePage(c.url, c.title, c.content))
  );
  return pages
    .filter((p): p is PromiseFulfilledResult<ReadablePage> => p.status === "fulfilled")
    .map((p) => p.value);
}
