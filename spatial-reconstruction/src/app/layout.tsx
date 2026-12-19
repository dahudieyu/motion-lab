/**
 * 文件作用：根布局（服务端组件）：设置语言、元数据并引入全局样式。
 */

import type { Metadata, Viewport } from "next";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/jetbrains-mono";
import "@/flora/index.css";

export const metadata: Metadata = {
  title: "FLORA // MORPH — 千面之花",
  description:
    "千面之花 · 六种材质、八种变形与实时合成声景的交互式三维花朵。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F2EFE9",
  colorScheme: "light",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
