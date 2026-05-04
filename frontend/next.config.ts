import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ---------------------------------------------------------------------------
  // Partial Pre-rendering (PPR)
  // ---------------------------------------------------------------------------
  // In Next.js 16.x, `experimental.ppr` was merged into `cacheComponents`.
  // Routes that export `experimental_ppr = true` will still work.
  // Ref: NEXTJS15_BEST_PRACTICES.md §1 Partial Pre-rendering
  cacheComponents: true,

  // ---------------------------------------------------------------------------
  // after() API
  // ---------------------------------------------------------------------------
  // `after` is now stable and available by default in Next.js 16.x.
  // No config flag is needed — import { after } from 'next/server' directly.
  // Ref: NEXTJS15_BEST_PRACTICES.md §8 Background Processing

  // ---------------------------------------------------------------------------
  // React Compiler
  // ---------------------------------------------------------------------------
  // Enable once the plugin is installed:
  //   npm install --save-dev babel-plugin-react-compiler
  // Then add inside experimental: { reactCompiler: true }
  // Ref: NEXTJS15_BEST_PRACTICES.md §13 React Compiler Integration
};

export default nextConfig;
