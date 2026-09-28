import type { NextConfig } from "next";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/app/businesses/*/memory": ["./prompts/*.md"],
    "/app/businesses/*/execution": ["./prompts/*.md"],
    "/app/businesses/*/strategy": ["./prompts/*.md"],
    "/app/businesses/*/research": ["./prompts/*.md"],
  },
  ...(appUrl ? { env: { NEXT_PUBLIC_APP_URL: appUrl } } : {}),
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  reactStrictMode: true,
};

export default nextConfig;
