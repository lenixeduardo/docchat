import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "DocChat — Converse com seus arquivos CSV, PDF e Word",
  description:
    "Faça upload de planilhas CSV, PDFs e documentos Word (.docx) e tire dúvidas com análise precisa e citações de fonte usando Gemini API.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans selection:bg-teal-500/20 selection:text-teal-900 dark:selection:text-teal-200">
        {children}
      </body>
    </html>
  );
}
