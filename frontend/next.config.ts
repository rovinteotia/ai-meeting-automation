import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // In Next.js 16.x, `experimental.ppr` was merged into `cacheComponents`.
  // Routes that export `experimental_ppr = true` will still work.
  // Ref: NEXTJS15_BEST_PRACTICES.md section 1, Partial Pre-rendering
  cacheComponents: true,

  // `after` is stable in Next.js 16.x, so no config flag is needed.
  // Import it directly from `next/server` when background work is needed.
  // Ref: NEXTJS15_BEST_PRACTICES.md section 8, Background Processing

  // Enable once the plugin is installed:
  //   npm install --save-dev babel-plugin-react-compiler
  // Then add inside experimental: { reactCompiler: true }
  // Ref: NEXTJS15_BEST_PRACTICES.md section 13, React Compiler Integration
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
