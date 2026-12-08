import "server-only";
import { db } from "./db";
import {
  calcular, CIFRA_CLAVE, completas, IA, MIN_RESPUESTAS, PREGUNTA_FOCO, PREGUNTAS, respuestasValidas, TITULARES,
  type Respuestas,
} from "./datos";

/** Cifras absolutas (personas), no porcentajes: con unas 20 personas "11 de 20" se entiende mejor. */
export type Sala = {
  /** respuestas terminadas sobre las que se calcula todo */
  n: number;
  /** personas con riesgo alto, por problema */
  riesgoAlto: number[];
  /** personas de cada uno de los tres titulares */
  titulares: number[];
  /** personas cuya empresa ya usa IA */
  ia: number;
  /** personas que eligieron cada respuesta de la pregunta de foco de cada problema */
  foco: number[][];
  /** cifra clave de cada problema (personas) */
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
      n,
      riesgoAlto: [0, 1, 2, 3, 4].map((p) => resultados.filter((r) => r.niveles[p] === "Alto").length),
      titulares: TITULARES.map((t) => cuenta(t.q, t.desde)),
      ia: cuenta(IA.q, IA.desde),
      foco: PREGUNTA_FOCO.map((q) => PREGUNTAS[q].opts.map((_, i) => terminadas.filter((r) => r[q] === i).length)),
      clave: CIFRA_CLAVE.map((c) => cuenta(c.q, c.desde)),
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
