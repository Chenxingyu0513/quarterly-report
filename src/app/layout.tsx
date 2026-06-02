import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "客服区抄收质量工作汇总",
    template: "%s — 抄收质量汇报",
  },
  description: "客服区抄收质量工作季度汇报生成、发布与归档系统",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "客服区抄收质量工作汇总",
    description: "客服区抄收质量工作季度汇报生成、发布与归档系统",
    siteName: "抄收质量汇报",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={`${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <div className="noise-overlay" />
        {children}
      </body>
    </html>
  );
}
