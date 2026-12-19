import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  /**
   * Next.js 16 在开发模式下默认只允许 localhost 请求 dev 资源（JS chunk / HMR）。
   * 通过本机局域网 IP（例如终端打印的 Network 地址）打开页面时，
   * 需要把这些 hostname 加入白名单，否则页面只有服务端 HTML、客户端脚本被拦截。
   * 通配符按 hostname 的一段匹配，覆盖常见内网 IPv4 网段。
   */
  allowedDevOrigins: ["10.132.167.133", "10.*.*.*", "192.168.*.*", "172.*.*.*"],
};

export default nextConfig;
