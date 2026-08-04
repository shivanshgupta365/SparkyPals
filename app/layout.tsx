import type { Metadata } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";

import { AppTelemetryProvider } from "@/components/social/app-telemetry-provider";

import "./globals.css";

const bodyFont = Manrope({
  subsets: ["latin"],
  variable: "--font-body",
});

const headingFont = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-heading",
});

export const metadata: Metadata = {
  title: "SparkyPals",
  description:
    "SparkyPals is a cosmic public-entry experience for kids and teens up to 16, with landing, sign in, and sign up flows built for a safer social product.",
  icons: {
    icon: "/sparkypals-logo.png",
    shortcut: "/sparkypals-logo.png",
    apple: "/sparkypals-logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${bodyFont.variable} ${headingFont.variable} antialiased`}>
        <AppTelemetryProvider>{children}</AppTelemetryProvider>
      </body>
    </html>
  );
}
