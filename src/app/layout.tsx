import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegister } from "@/components/Pwa";

export const metadata: Metadata = {
  title: "MenuLens - 你的 AI 美食助手",
  description: "菜单识别点单、拍照识菜、真实评价搜索和 AI 菜谱助手",
  applicationName: "MenuLens",
  manifest: "/manifest.webmanifest",
  icons: {
    apple: [{ url: "/pwa-192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "MenuLens",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#d94f2b",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
