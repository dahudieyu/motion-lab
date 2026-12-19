import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  /**
   * Next.js 16 dev 模式默认只允许 localhost 加载客户端资源。
   * 允许常见内网 IPv4 网段，方便用终端打印的 Network 地址在同一局域网预览。
   */
  allowedDevOrigins: ["10.132.167.133", "10.*.*.*", "192.168.*.*", "172.*.*.*"],
};

export default nextConfig;
