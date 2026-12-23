"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// 模型输出偶尔会转义 markdown 符号，先清理再渲染
function clean(text: string): string {
  return text.replace(/\\([#*|>\-_[\]`.])/g, "$1").replace(/\\n/g, "\n");
}

export default function Markdown({ text }: { text: string }) {
  return (
    <div className="md text-sm">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{clean(text)}</ReactMarkdown>
    </div>
  );
}
