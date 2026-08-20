import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Marketing Second Brain",
  description: "Secure multi-tenant growth-platform foundation.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
