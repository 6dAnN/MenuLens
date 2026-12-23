import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MenuLens - 你的 AI 美食助手",
  description: "菜单识别点单、拍照识菜、AI 菜谱助手",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
