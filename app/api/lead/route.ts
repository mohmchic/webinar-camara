import { z } from "zod";
import { db, dbErp } from "@/lib/db";
import { SESION } from "@/lib/config";
import { calcular, completas, PROBLEMAS, PREGUNTAS, respuestasValidas, ACCIONES } from "@/lib/datos";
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
    // El primer bloque (hasta la primera línea en blanco) es el resultado de la persona, listo para
    // pegarlo en su email: el README explica cómo sacarlo con split_part para la combinación de correspondencia.
    const mensaje = [
      `Índice de dependencia: ${res.indice}/100`,
      ...PROBLEMAS.map((p, i) => `${p}: ${res.niveles[i]} (${res.puntos[i]} de 6)`),
      `Por dónde empezar: ${PROBLEMAS[res.principal]}. Mañana, sin gastar nada: ${ACCIONES[res.principal]}`,
      "",
      `Autodiagnóstico en directo · sesión ${SESION}`,
      perfil,
      "",
      `Quiere el informe por email: sí`,
      `Acepta que Procesim le contacte: ${body.contacto ? "sí" : "no"}`,
    ].join("\n");

    // 1) Reserva el envío (evita leads duplicados si llegan dos peticiones a la vez)
    const reservado = await sql`
      update diagnostico.respuestas set email_enviado = true, updated_at = now()
       where sesion = ${SESION} and participante = ${body.participante} and email_enviado = false
       returning id`;
    if (reservado.length === 0) return json({ ok: true, repetido: true });

    const lead = {
      name: body.nombre,
      email: body.email.toLowerCase(),
      company: body.empresa,
      message: mensaje.slice(0, 2000),
      page: "autodiagnostico/" + SESION,
      status: "nuevo",
      interest_level: body.contacto ? "valorando" : "curiosidad",
      utm_source: "camara-alava",
      utm_medium: "evento",
      utm_campaign: SESION,
      landing_page: "autodiagnostico",
    };

    try {
      // 2) Guarda el lead en la base propia
      await sql`insert into diagnostico.leads ${sql(lead)}`;
    } catch (err) {
      await sql`update diagnostico.respuestas set email_enviado = false
                 where sesion = ${SESION} and participante = ${body.participante}`;
      throw err;
    }

    // 3) Opcional: copia en public.web_leads del ERP. Si falla, el lead ya está guardado.
    const erp = dbErp();
    if (erp) {
      try {
        await erp`insert into public.web_leads ${erp(lead)}`;
      } catch (err) {
        console.error("lead → ERP", err);
      }
    }
    return json({ ok: true });
  } catch (err) {
    console.error("lead", err);
    return json({ error: "No se ha podido enviar. Inténtalo de nuevo." }, 500);
  }
}
