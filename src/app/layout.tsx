import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "@fortawesome/fontawesome-free/css/all.min.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Çınar Apartmanı Yönetim Portalı",
  description: "28 Bağımsız Bölüm Apartman Yönetim Sistemi",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="h-full bg-slate-50">
      <body className={`${inter.className} h-full text-slate-800 flex flex-col bg-slate-100 antialiased`}>
        {children}
      </body>
    </html>
  );
}
