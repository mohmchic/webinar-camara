import "server-only";
import { db } from "./db";
import {
  calcular, CIFRA_CLAVE, completas, IA, MIN_RESPUESTAS, PREGUNTA_FOCO, PREGUNTAS, respuestasValidas, TITULARES,
  type Respuestas,
} from "./datos";

export type Sala = {
  /** % con riesgo alto por problema */
  riesgoAlto: number[];
  /** % de los tres titulares */
  titulares: number[];
  /** % de empresas que ya usan IA */
  ia: number;
  /** reparto en % de la pregunta de foco de cada problema */
  foco: number[][];
  /** cifra clave de cada problema */
  clave: number[];
};

export type EstadoPublico = {
  sesion: string;
  fase: number;
  paso: number;
  empezados: number;
  terminados: number;
  /** null hasta que hay al menos MIN_RESPUESTAS terminadas (privacidad) */
  sala: Sala | null;
};

export type EstadoMando = EstadoPublico & { emails: number };

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

export async function leerEstado(sesion: string): Promise<EstadoMando | null> {
  const sql = db();
  const [s] = await sql<{ fase: number; paso: number }[]>`
    select fase, paso from diagnostico.sesiones where codigo = ${sesion}`;
  if (!s) return null;

  const filas = await sql<{ respuestas: number[]; terminado: boolean; email_enviado: boolean }[]>`
    select respuestas, terminado, email_enviado from diagnostico.respuestas where sesion = ${sesion}`;

  const terminadas: Respuestas[] = filas
    .filter((f) => f.terminado && respuestasValidas(f.respuestas) && completas(f.respuestas))
    .map((f) => f.respuestas);
  const n = terminadas.length;

  let sala: Sala | null = null;
  if (n >= MIN_RESPUESTAS) {
    const resultados = terminadas.map(calcular);
    const cuenta = (q: number, desde: number) => terminadas.filter((r) => (r[q] ?? 0) >= desde).length;
    sala = {
      riesgoAlto: [0, 1, 2, 3, 4].map((p) => pct(resultados.filter((r) => r.niveles[p] === "Alto").length, n)),
      titulares: TITULARES.map((t) => pct(cuenta(t.q, t.desde), n)),
      ia: pct(cuenta(IA.q, IA.desde), n),
      foco: PREGUNTA_FOCO.map((q) => PREGUNTAS[q].opts.map((_, i) => pct(terminadas.filter((r) => r[q] === i).length, n))),
      clave: CIFRA_CLAVE.map((c) => pct(cuenta(c.q, c.desde), n)),
    };
  }

  return {
    sesion,
    fase: s.fase,
    paso: s.paso,
    empezados: filas.length,
    terminados: n,
    emails: filas.filter((f) => f.email_enviado).length,
    sala,
  };
}
