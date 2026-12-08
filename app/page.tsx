import { Movil } from "@/components/Movil";
import { SESION } from "@/lib/config";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <Movil
      sesion={SESION}
      cabecera={process.env.MOBILE_HEADER || "Cámara de Álava · 10.12"}
      privacidad={process.env.NEXT_PUBLIC_PRIVACY_URL || "https://procesim.com"}
      kit={process.env.NEXT_PUBLIC_KIT_URL?.trim() || null}
    />
  );
}
