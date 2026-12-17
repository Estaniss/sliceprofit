import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SliceProfit", template: "%s · SliceProfit" },
  description:
    "Precificação para impressão 3D: descubra o custo real e o preço de venda das suas peças.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={GeistSans.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
