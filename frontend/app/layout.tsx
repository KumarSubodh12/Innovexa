import type { Metadata } from "next";
import "./globals.css";
import "./marketing.css";

export const metadata: Metadata = {
  title: "MÉDISAVOIR | Pharmacy Intelligence",
  description: "Smart pharmacy inventory, expiry monitoring and demand intelligence."
};

export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
