import type { Metadata } from "next";
import QRCode from "qrcode";
import { Proyector } from "@/components/Proyector";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Proyector · Procesim" };

export default async function Page() {
  const url = (process.env.NEXT_PUBLIC_SITE_URL || "https://diagnostico.procesim.com").replace(/\/$/, "");
  const qr = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#16181B", light: "#FFFFFF" } });
  return (
    <Proyector
      qrSvg={qr}
      dominio={url.replace(/^https?:\/\//, "")}
      fecha={process.env.PROJECTOR_HEADER || "Cámara de Álava · 10 de diciembre"}
    />
  );
}
