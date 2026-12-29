"use client";

type StreamResult = {
  text: string;
  analysisId: string | null;
};

export async function streamPost(
  url: string,
  body: unknown,
  onText: (text: string) => void
): Promise<StreamResult> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: "请求失败" }));
    if (data.code === "GUEST_LIMIT") {
      window.dispatchEvent(new CustomEvent("ml:auth-required"));
    }
    throw new Error(data.error || "请求失败");
  }
  if (!res.body) return { text: "", analysisId: null };

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text);
  }
  text += decoder.decode();
  if (text) onText(text);

  return { text, analysisId: res.headers.get("x-analysis-id") };
}
