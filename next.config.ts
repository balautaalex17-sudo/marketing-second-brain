import type { NextConfig } from "next";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);

const nextConfig: NextConfig = {
  ...(process.env.RESEARCH_STUDIO_DIST_DIR
    ? { distDir: process.env.RESEARCH_STUDIO_DIST_DIR }
    : {}),
  outputFileTracingIncludes: {
    "/app/businesses/*/memory": ["./prompts/*.md"],
    "/app/businesses/*/execution": ["./prompts/*.md"],
    "/app/businesses/*/strategy": ["./prompts/*.md"],
    "/app/businesses/*/research": ["./prompts/*.md"],
  },
  ...(appUrl ? { env: { NEXT_PUBLIC_APP_URL: appUrl } } : {}),
  serverExternalPackages: ["@resvg/resvg-js"],
  async redirects() {
    return [
      { source: "/index.html", destination: "/preview/overview", permanent: false },
      { source: "/research-overview.html", destination: "/preview/overview", permanent: false },
      {
        source: "/investigation-editor.html",
        destination: "/preview/overview",
        permanent: false,
      },
      {
        source: "/research-market.html",
        destination: "/preview/research?tab=market",
        permanent: false,
      },
      {
        source: "/research-customers.html",
        destination: "/preview/research?tab=customers",
        permanent: false,
      },
      {
        source: "/research-customers-v2.html",
        destination: "/preview/research?tab=customers",
        permanent: false,
      },
      {
        source: "/research-competitors.html",
        destination: "/preview/research?tab=competitors",
        permanent: false,
      },
      { source: "/demo/fieldwork/:path*", destination: "/workspace/:path*", permanent: false },
      { source: "/demo", destination: "/workspace", permanent: false },
    ];
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  reactStrictMode: true,
};

export default nextConfig;
