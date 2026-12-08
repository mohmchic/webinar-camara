import type { Metadata } from "next";
import QRCode from "qrcode";
import { Proyector } from "@/components/Proyector";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Proyector · Procesim" };

export default async function Page() {
  const url = (process.env.NEXT_PUBLIC_SITE_URL || "https://diagnostico.procesim.com").replace(/\/$/, "");
  const opciones = { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#16181B", light: "#FFFFFF" } } as const;
  const qr = await QRCode.toString(url, opciones);
  const kitUrl = process.env.NEXT_PUBLIC_KIT_URL?.trim();
  const kit = kitUrl ? { qrSvg: await QRCode.toString(kitUrl, opciones), dominio: kitUrl.replace(/^https?:\/\//, "") } : null;
  return (
    <Proyector
      qrSvg={qr}
      dominio={url.replace(/^https?:\/\//, "")}
      fecha={process.env.PROJECTOR_HEADER || "Cámara de Álava · 10 de diciembre"}
      kit={kit}
    />
  );
}
