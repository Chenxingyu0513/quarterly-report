import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "抄表质控个人工作平台",
    template: "%s - 抄表质控个人工作平台",
  },
  description: "面向个人抄表质控工作的案例管理、汇报生成、专项工作与归档平台",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "抄表质控个人工作平台",
    description: "面向个人抄表质控工作的案例管理、汇报生成、专项工作与归档平台",
    siteName: "抄表质控个人工作平台",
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
