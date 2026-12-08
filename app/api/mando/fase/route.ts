import { z } from "zod";
import { esPresentador } from "@/lib/auth";
import { db } from "@/lib/db";
import { SESION } from "@/lib/config";
import { json, leerJson, mismoOrigen } from "@/lib/http";
import { N_FASES, N_PASOS } from "@/lib/datos";

const Body = z.object({
  fase: z.number().int().min(0).max(N_FASES - 1),
  paso: z.number().int().min(0).max(N_PASOS - 1),
});

export async function POST(req: Request) {
  if (!mismoOrigen(req)) return json({ error: "origen no permitido" }, 403);
  if (!(await esPresentador())) return json({ error: "no autorizado" }, 401);
  let body;
  try {
    body = Body.parse(await leerJson(req, 256));
  } catch {
    return json({ error: "datos no válidos" }, 400);
  }
  try {
    await db()`update diagnostico.sesiones set fase = ${body.fase}, paso = ${body.paso}, updated_at = now()
               where codigo = ${SESION}`;
    return json({ ok: true });
  } catch (err) {
    console.error("mando/fase", err);
    return json({ error: "error interno" }, 500);
  }
}
