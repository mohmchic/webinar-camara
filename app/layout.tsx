import type { Metadata, Viewport } from "next";
import { Archivo, Barlow_Condensed } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--f-archivo" });
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["500"], variable: "--f-barlow" });

export const metadata: Metadata = {
  title: "Autodiagnóstico · Procesim",
  description: "¿Qué pasa el día que se jubila quien lo sabe todo?",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F4F2ED",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${archivo.variable} ${barlow.variable}`}>
      <body>{children}</body>
    </html>
  );
}
