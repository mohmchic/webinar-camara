import type { Metadata } from "next";
import { Mando } from "@/components/Mando";
import { SESION } from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mando · Procesim" };

export default function Page() {
  return <Mando sesion={SESION} />;
}
