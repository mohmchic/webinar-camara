import { leerEstado } from "@/lib/agregados";
import { SESION } from "@/lib/config";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

// Estado público: fase actual y datos agregados de la sala (nunca respuestas individuales).
// Se cachea 1 s en la CDN de Vercel: con 100 móviles consultando, la base de datos recibe ~1 consulta/s.
export async function GET() {
  try {
    const e = await leerEstado(SESION);
    if (!e) return json({ error: "sesión no encontrada" }, 404);
    const { emails: _omit, ...publico } = e;
    return json(publico, 200, { "Cache-Control": "public, max-age=0, s-maxage=1, stale-while-revalidate=2" });
  } catch (err) {
    console.error("estado", err);
    return json({ error: "error interno" }, 500);
  }
}
