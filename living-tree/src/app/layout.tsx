import type { Metadata, Viewport } from "next";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "金月松亭瀑泉图 · 中国大漆山水动态复刻",
  description:
    "以 Next.js 与 HTML5 Canvas 2D 实时复刻的中国传统青绿描金大漆山水画：贴金满月、鎏金流云、青绿峭峰、古松金亭、三叠流金飞瀑与玄漆金波静湖。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b0704",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
