import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VelaOS — Global AI Business Operating System",
  manifest: "/manifest.json",
  description:
    "Multi-tenant worldwide AI Business Operating Platform for workforce management, predictive asset monitoring, multilingual customer voice & chat AI, automated paperwork, and Stripe Connect invoicing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-[#2E254B] text-[#F8FAFC]">
        {children}
      </body>
    </html>
  );
}
