import path from "node:path";
import type { NextConfig } from "next";
const SECURITY_HEADERS = [
  { key: "X-DNS-Prefetch-Control", value: "on" },
  // X-Frame-Options removed — Teams loads the app inside an iframe.
  // CSP frame-ancestors is the modern, granular alternative.
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors teams.microsoft.com *.teams.microsoft.com *.skype.com *.microsoft.com;",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  devIndicators: false,
  // `after` is stable in Next.js 16.x, so no config flag is needed.
  // Import it directly from `next/server` when background work is needed.
  // Ref: NEXTJS15_BEST_PRACTICES.md section 8, Background Processing

  // Enable once the plugin is installed:
  //   npm install --save-dev babel-plugin-react-compiler
  // Then add inside experimental: { reactCompiler: true }
  // Ref: NEXTJS15_BEST_PRACTICES.md section 13, React Compiler Integration
  cacheComponents: true,
  turbopack: {
    root: path.resolve(__dirname),
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },

  async headers() {
    return [
      {
        // Apply security headers to all routes
        source: "/(.*)",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;
