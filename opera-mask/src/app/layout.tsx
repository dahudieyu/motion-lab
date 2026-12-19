/**
 * 文件作用：「千面」根布局（服务端组件）：设置语言、元数据并引入全局样式。
 */

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "千面 QIAN MIAN — 中国古代戏曲面具数字戏台",
  description:
    "以中国古代戏曲脸谱为灵感的实时三维交互动画：赤、墨、金、霜四面原创脸谱，支持变脸、描金与巡演。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0F0E0C",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
