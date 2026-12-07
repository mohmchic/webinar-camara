import { z } from "zod";
import { db } from "@/lib/db";
import { SESION } from "@/lib/config";
import { completas, N_PREGUNTAS, respuestasValidas } from "@/lib/datos";
import { json, leerJson, mismoOrigen } from "@/lib/http";

const Body = z.object({
  participante: z.uuid(),
  respuestas: z.array(z.number().int().min(0).max(4).nullable()).length(N_PREGUNTAS),
});

const MAX_PARTICIPANTES = 600;

export async function POST(req: Request) {
  if (!mismoOrigen(req)) return json({ error: "origen no permitido" }, 403);
  let body;
  try {
    body = Body.parse(await leerJson(req));
  } catch {
    return json({ error: "datos no válidos" }, 400);
  }
  if (!respuestasValidas(body.respuestas)) return json({ error: "datos no válidos" }, 400);

  const terminado = completas(body.respuestas);
  const sql = db();
  try {
    const [s] = await sql<{ abierta: boolean; n: number }[]>`
      select s.abierta, (select count(*)::int from diagnostico.respuestas r where r.sesion = s.codigo) as n
      from diagnostico.sesiones s where s.codigo = ${SESION}`;
    if (!s || !s.abierta) return json({ error: "sesión cerrada" }, 409);

    const filas = await sql`
      update diagnostico.respuestas
         set respuestas = ${body.respuestas as (number | null)[]}::smallint[],
             terminado = ${terminado}, updated_at = now()
       where sesion = ${SESION} and participante = ${body.participante}
       returning id`;
    if (filas.length === 0) {
      if (s.n >= MAX_PARTICIPANTES) return json({ error: "sesión llena" }, 429);
      await sql`
        insert into diagnostico.respuestas (sesion, participante, respuestas, terminado)
        values (${SESION}, ${body.participante}, ${body.respuestas as (number | null)[]}::smallint[], ${terminado})
        on conflict (sesion, participante) do update
          set respuestas = excluded.respuestas, terminado = excluded.terminado, updated_at = now()`;
    }
    return json({ ok: true });
  } catch (err) {
    console.error("respuesta", err);
    return json({ error: "error interno" }, 500);
  }
}
