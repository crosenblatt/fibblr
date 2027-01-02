import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Serve the iPhone policy without loading the web game's sign-in flow.
  async rewrites() {
    return [{ source: "/privacy", destination: "/privacy.html" }];
  },
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
