import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Çınar Apartmanı Yönetim Portalı",
  description: "28 Bağımsız Bölüm Aidat, Kasa ve Arıza Takip Sistemi",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="h-full bg-slate-50">
      <head>
        <link
          rel="stylesheet"
          href="https://cloudflare.com"
        />
      </head>
      <body className={`${inter.className} h-full text-slate-800 flex flex-col bg-slate-100 antialiased`}>
        {children}
      </body>
    </html>
  );
}
