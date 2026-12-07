import { esPresentador } from "@/lib/auth";
import { leerEstado } from "@/lib/agregados";
import { SESION } from "@/lib/config";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await esPresentador())) return json({ error: "no autorizado" }, 401);
  try {
    const e = await leerEstado(SESION);
    if (!e) return json({ error: "sesión no encontrada" }, 404);
    return json(e);
  } catch (err) {
    console.error("mando/estado", err);
    return json({ error: "error interno" }, 500);
  }
}
