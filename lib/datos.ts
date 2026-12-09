// Contenido y cálculo del autodiagnóstico. Compartido entre cliente y servidor.

export type Pregunta = {
  id: string;
  /** 0 = perfil; 1..5 = problema */
  prob: number;
  texto: string;
  opts: string[];
};

// Orden y nombres iguales que en la presentación: Dependencia, Visibilidad, Duplicidad, Rastro y Gobierno.
export const PROBLEMAS = ["Dependencia", "Visibilidad", "Duplicidad", "Rastro", "Gobierno"] as const;

/** Qué significa cada problema, en una línea (móvil y proyector) */
export const PROBLEMAS_DESC = [
  "El conocimiento está en una sola cabeza",
  "La información hay que pedirla",
  "Los mismos datos se teclean varias veces",
  "No se puede reconstruir qué pasó",
  "Nadie decide qué se le pide al sistema",
] as const;

export const ACCIONES = [
  "entrevista una hora a la persona clave con el guion y escribe sus 10 primeras fichas de criterio.",
  "escribe las 3 preguntas que te gustaría ver respondidas cada lunes.",
  "sigue un pedido, encargo o servicio de principio a fin y cuenta cuántas veces se teclea.",
  "elige un pedido, encargo o servicio de hace 6 meses y cronometra cuánto tardáis en reconstruir su historia.",
  "nombra a una persona responsable de procesos, aunque sea a tiempo parcial.",
] as const;

const mk = (id: string, prob: number, texto: string, opts: string[]): Pregunta => ({ id, prob, texto, opts });

export const PREGUNTAS: Pregunta[] = [
  mk("rol", 0, "¿Cuál es tu papel?", ["Gerencia", "Operaciones o producción", "Calidad", "Administración o finanzas", "Otro"]),
  mk("tam", 0, "¿Cuántas personas sois?", ["Menos de 10", "De 10 a 49", "De 50 a 249", "250 o más"]),
  mk("sector", 0, "¿A qué se dedica tu empresa?", ["Fabricación", "Distribución o transporte", "Servicios", "Formación", "Otro"]),
  mk("ia", 0, "¿Cómo usáis hoy la IA?", ["Nada", "Alguien usa ChatGPT o Copilot por su cuenta", "En algún proceso concreto", "Tenemos un proyecto en marcha"]),
  // 1 · Dependencia
  mk("p1a", 1, "Si la persona que más sabe falta dos semanas, ¿qué pasa?", ["Seguimos igual", "Vamos más lentos", "Algunas cosas se paran", "Se para todo lo suyo"]),
  mk("p1b", 1, "¿Cuántas personas clave se jubilan en los próximos 5 años?", ["Ninguna", "Una", "Dos", "Tres o más, o no lo sé"]),
  // 2 · Visibilidad
  mk("p2a", 2, "Para saber el margen real de un pedido, encargo o servicio ya terminado…", ["Lo veo en pantalla", "Pido un listado y lo tengo hoy", "Tarda días", "No se puede saber"]),
  mk("p2b", 2, "¿Cuántos Excel mantiene alguien a mano al lado del programa de gestión?", ["Ninguno", "1 o 2", "De 3 a 5", "Más de 5"]),
  // 3 · Duplicidad
  mk("p3a", 3, "Un pedido, encargo o servicio que llega por email o en PDF, ¿cuántas veces se teclea hasta facturarlo?", ["Una", "Dos", "Tres", "Cuatro o más, o no lo sé"]),
  mk("p3b", 3, "¿Cuántas horas a la semana pasa la oficina copiando datos de un sitio a otro?", ["Menos de 2", "De 2 a 5", "De 5 a 15", "Más de 15"]),
  // 4 · Rastro
  mk("p4a", 4, "Un cliente reclama un pedido, encargo o servicio de hace 6 meses. ¿En cuánto sabéis quién hizo qué, con qué y cuándo?", ["Minutos", "Horas", "Días", "No podríamos"]),
  mk("p4b", 4, "¿Os exigen certificados o trazabilidad por lote?", ["No", "A veces", "Habitualmente", "Es condición para seguir de proveedor"]),
  // 5 · Gobierno
  mk("p5a", 5, "Cuando alguien pide un cambio en el programa de gestión o un Excel nuevo, ¿quién decide?", ["Un responsable con criterio", "Dirección, caso a caso", "Cada uno se lo apaña", "Nadie, gana quien más insiste"]),
  mk("p5b", 5, "¿Hay alguien con tiempo asignado a procesos y sistemas?", ["Sí, dedicado", "Sí, a tiempo parcial", "De forma informal", "No"]),
];

export const N_PREGUNTAS = PREGUNTAS.length; // 14

/** Índice (0..13) de una pregunta por su id */
const qi = (id: string) => {
  const i = PREGUNTAS.findIndex((q) => q.id === id);
  if (i < 0) throw new Error(`Pregunta desconocida: ${id}`);
  return i;
};

/** Índice de la pregunta que se enseña en la pantalla de foco de cada problema */
export const PREGUNTA_FOCO = [qi("p1a"), qi("p2a"), qi("p3a"), qi("p4a"), qi("p5a")] as const;

/**
 * Cifra clave de cada problema: pregunta y desde qué respuesta cuenta (índice de opción).
 * El texto va detrás de "N de M", p. ej. "11 de 20 tienen a alguien clave que se jubila en 5 años".
 */
export const CIFRA_CLAVE: { q: number; desde: number; texto: string }[] = [
  // "Una" o más (incluye "no lo sé")
  { q: qi("p1b"), desde: 1, texto: "tienen a alguien clave que se jubila en 5 años, o no lo saben" },
  // "Tarda días" o "No se puede saber"
  { q: qi("p2a"), desde: 2, texto: "tardan días o no pueden saber el margen real de un pedido, encargo o servicio" },
  // "Tres" o "Cuatro o más, o no lo sé"
  { q: qi("p3a"), desde: 2, texto: "teclean lo mismo tres veces o más hasta facturar, o no lo saben" },
  // "Días" o "No podríamos"
  { q: qi("p4a"), desde: 2, texto: "tardarían días o no podrían reconstruir un pedido, encargo o servicio de hace 6 meses" },
  // "Cada uno se lo apaña" o "Nadie, gana quien más insiste"
  { q: qi("p5a"), desde: 2, texto: "dicen que cada uno se lo apaña o que nadie decide qué se le pide al sistema" },
];

/** Los tres titulares de "Así está la sala" (Dependencia, Duplicidad y Gobierno) */
export const TITULARES = [CIFRA_CLAVE[0], CIFRA_CLAVE[2], CIFRA_CLAVE[4]];

/** "Empresas que ya usan IA": respuestas "En algún proceso concreto" o "Tenemos un proyecto en marcha" */
export const IA = { q: qi("ia"), desde: 2 };

/**
 * Fases del mando, en el orden del guion.
 * Los minutos son orientativos: ajustadlos al guion final.
 */
export const FASES: { t: string; min: string }[] = [
  { t: "Entrada y QR", min: "00" },
  { t: "Diagnóstico abierto", min: "05" },
  { t: "Resultados de la sala", min: "13" },
  ...PROBLEMAS.map((t, i) => ({ t, min: String(20 + i * 8) })),
  { t: "Agentes", min: "60" },
  { t: "Hoja de ruta", min: "68" },
  { t: "Debate", min: "75" },
  { t: "Cierre", min: "88" },
];

export const FASE_PRIMER_PROBLEMA = 3;
export const FASE_CIERRE = FASES.length - 1; // 11
export const N_FASES = FASES.length; // 12

/** Cada problema se cuenta en dos mitades */
export const PASOS_FOCO = ["Sin tecnología · Beñat", "Con IA · Moha"];
export const N_PASOS = PASOS_FOCO.length;

/** Fases 3..7 son las de foco en un problema. Devuelve 0..4 o -1. */
export const problemaDeFase = (fase: number) =>
  fase >= FASE_PRIMER_PROBLEMA && fase < FASE_PRIMER_PROBLEMA + PROBLEMAS.length ? fase - FASE_PRIMER_PROBLEMA : -1;

/** Los datos de la sala se enseñan en vivo desde la primera respuesta terminada */
export const MIN_RESPUESTAS = 1;

export type Nivel = "Alto" | "Medio" | "Bajo";
export type Respuestas = (number | null)[];

export type Resultado = {
  puntos: number[]; // 0..6 por problema
  niveles: Nivel[];
  indice: number; // 0..100
  principal: number; // 0..4
};

export const nivelDe = (p: number): Nivel => (p >= 5 ? "Alto" : p >= 3 ? "Medio" : "Bajo");

export function calcular(r: Respuestas): Resultado {
  const puntos = [1, 2, 3, 4, 5].map((p) =>
    PREGUNTAS.reduce((acc, q, i) => acc + (q.prob === p ? Math.min(3, Math.max(0, r[i] ?? 0)) : 0), 0),
  );
  const total = puntos.reduce((a, b) => a + b, 0);
  let principal = 0;
  puntos.forEach((v, i) => {
    if (v > puntos[principal]) principal = i;
  });
  return { puntos, niveles: puntos.map(nivelDe), indice: Math.round((total / 30) * 100), principal };
}

/** Comprueba que un array de respuestas es válido para las 14 preguntas */
export function respuestasValidas(r: unknown): r is Respuestas {
  if (!Array.isArray(r) || r.length !== N_PREGUNTAS) return false;
  return r.every((v, i) => v === null || (Number.isInteger(v) && v >= 0 && v < PREGUNTAS[i].opts.length));
}

export const completas = (r: Respuestas) => r.every((v) => v !== null);

export const op = (n: number) => `OP ${n * 10}`;
