import { z } from "zod";
import { db } from "@/lib/db";
import { SESION } from "@/lib/config";
import { calcular, completas, PROBLEMAS, PREGUNTAS, respuestasValidas, ACCIONES, op } from "@/lib/datos";
import { json, leerJson, mismoOrigen } from "@/lib/http";

const limpio = (max: number) =>
  z.string().trim().min(1).max(max).transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, ""));

const Body = z.object({
  participante: z.uuid(),
  nombre: limpio(120),
  empresa: limpio(160),
  email: z.email().max(160),
  informe: z.literal(true),
  contacto: z.boolean(),
  web: z.string().max(0).optional(), // honeypot: los bots lo rellenan
});

export async function POST(req: Request) {
  if (!mismoOrigen(req)) return json({ error: "origen no permitido" }, 403);
  let body;
  try {
    body = Body.parse(await leerJson(req));
  } catch {
    return json({ error: "Revisa los datos: nombre, empresa y un email válido." }, 400);
  }

  const sql = db();
  try {
    // El resultado se recalcula en el servidor a partir de lo guardado; no se confía en el cliente.
    const [r] = await sql<{ respuestas: number[]; email_enviado: boolean }[]>`
      select respuestas, email_enviado from diagnostico.respuestas
       where sesion = ${SESION} and participante = ${body.participante}`;
    if (!r || !respuestasValidas(r.respuestas) || !completas(r.respuestas))
      return json({ error: "Primero termina el diagnóstico." }, 409);
    if (r.email_enviado) return json({ ok: true, repetido: true });

    const res = calcular(r.respuestas);
    const perfil = PREGUNTAS.slice(0, 4)
      .map((q, i) => `${q.texto} ${q.opts[r.respuestas[i]]}`)
      .join("\n");
    const mensaje = [
      `Autodiagnóstico en directo · sesión ${SESION}`,
      `Índice de dependencia: ${res.indice}/100`,
      ...PROBLEMAS.map((p, i) => `${op(i + 1)} ${p}: ${res.niveles[i]} (${res.puntos[i]}/6)`),
      `Empieza por: ${PROBLEMAS[res.principal]} → ${ACCIONES[res.principal]}`,
      "",
      perfil,
      "",
      `Quiere el informe por email: sí`,
      `Acepta que Procesim le contacte: ${body.contacto ? "sí" : "no"}`,
    ].join("\n");

    await sql.begin(async (tx) => {
      const upd = await tx`
        update diagnostico.respuestas set email_enviado = true, updated_at = now()
         where sesion = ${SESION} and participante = ${body.participante} and email_enviado = false
         returning id`;
      if (upd.length === 0) return; // ya enviado en otra petición simultánea
      await tx`
        insert into public.web_leads
          (name, email, company, message, page, status, interest_level, utm_source, utm_medium, utm_campaign, landing_page)
        values
          (${body.nombre}, ${body.email.toLowerCase()}, ${body.empresa}, ${mensaje.slice(0, 2000)},
           ${"autodiagnostico/" + SESION}, 'nuevo', ${body.contacto ? "valorando" : "curiosidad"},
           'camara-alava', 'evento', ${SESION}, 'autodiagnostico')`;
    });
    return json({ ok: true });
  } catch (err) {
    console.error("lead", err);
    return json({ error: "No se ha podido enviar. Inténtalo de nuevo." }, 500);
  }
}
