// Contenido y cálculo del autodiagnóstico. Compartido entre cliente y servidor.

export type Pregunta = {
  id: string;
  /** 0 = perfil; 1..5 = problema */
  prob: number;
  texto: string;
  opts: string[];
};

export const PROBLEMAS = [
  "El conocimiento en una cabeza",
  "Datos que se teclean varias veces",
  "Información que hay que pedir",
  "Trazabilidad",
  "Quién decide",
] as const;

/** Nombres cortos para las barras del proyector */
export const PROBLEMAS_CORTOS = [
  "Conocimiento en una cabeza",
  "Datos tecleados varias veces",
  "Información que hay que pedir",
  "Trazabilidad",
  "Quién decide",
] as const;

/** Títulos grandes en la pantalla de foco */
export const PROBLEMAS_TITULOS = [
  "El conocimiento está en una sola cabeza",
  "Datos que se teclean varias veces",
  "Información que hay que pedir",
  "Trazabilidad",
  "Quién decide",
] as const;

export const ACCIONES = [
  "entrevista una hora a la persona clave con el guion y escribe sus 10 primeras fichas de criterio.",
  "sigue un pedido de principio a fin y cuenta cuántas veces se teclea.",
  "escribe las 3 preguntas que te gustaría ver respondidas cada lunes.",
  "elige una pieza de hace 6 meses y cronometra cuánto tardáis en reconstruir su historia.",
  "nombra a una persona responsable de procesos, aunque sea a tiempo parcial.",
] as const;

const mk = (id: string, prob: number, texto: string, opts: string[]): Pregunta => ({ id, prob, texto, opts });

export const PREGUNTAS: Pregunta[] = [
  mk("rol", 0, "¿Cuál es tu papel?", ["Gerencia", "Operaciones o producción", "Calidad", "Administración o finanzas", "Otro"]),
  mk("tam", 0, "¿Cuántas personas sois?", ["Menos de 10", "De 10 a 49", "De 50 a 249", "250 o más"]),
  mk("fab", 0, "¿Cómo fabricáis?", ["Bajo pedido o plano, tiradas cortas", "En serie", "No fabricamos"]),
  mk("ia", 0, "¿Cómo usáis hoy la IA?", ["Nada", "Alguien usa ChatGPT o Copilot por su cuenta", "En algún proceso concreto", "Tenemos un proyecto en marcha"]),
  mk("p1a", 1, "Si la persona que más sabe falta dos semanas, ¿qué pasa?", ["Seguimos igual", "Vamos más lentos", "Algunas cosas se paran", "Se para todo lo suyo"]),
  mk("p1b", 1, "¿Cuántas personas clave se jubilan en los próximos 5 años?", ["Ninguna", "Una", "Dos", "Tres o más, o no lo sé"]),
  mk("p2a", 2, "Un pedido que llega en PDF, ¿cuántas veces se teclea hasta facturarlo?", ["Una", "Dos", "Tres", "Cuatro o más, o no lo sé"]),
  mk("p2b", 2, "¿Cuántas horas a la semana pasa la oficina copiando datos de un sitio a otro?", ["Menos de 2", "De 2 a 5", "De 5 a 15", "Más de 15"]),
  mk("p3a", 3, "Para saber el margen real de un pedido ya entregado…", ["Lo veo en pantalla", "Pido un listado y lo tengo hoy", "Tarda días", "No se puede saber"]),
  mk("p3b", 3, "¿Cuántos Excel mantiene alguien a mano al lado del ERP?", ["Ninguno", "1 o 2", "De 3 a 5", "Más de 5"]),
  mk("p4a", 4, "Un cliente reclama una pieza de hace 6 meses. ¿En cuánto tenéis material, máquina, operario y control?", ["Minutos", "Horas", "Días", "No podríamos"]),
  mk("p4b", 4, "¿Os exigen certificados o trazabilidad por lote?", ["No", "A veces", "Habitualmente", "Es condición para seguir de proveedor"]),
  mk("p5a", 5, "Cuando alguien pide un cambio en el ERP o un Excel nuevo, ¿quién decide?", ["Un responsable con criterio", "Dirección, caso a caso", "Cada uno se lo apaña", "Nadie, gana quien más insiste"]),
  mk("p5b", 5, "¿Hay alguien con tiempo asignado a procesos y sistemas?", ["Sí, dedicado", "Sí, a tiempo parcial", "De forma informal", "No"]),
];

export const N_PREGUNTAS = PREGUNTAS.length; // 14

/** Índice (0..13) de la pregunta que se enseña en la pantalla de foco de cada problema */
export const PREGUNTA_FOCO = [4, 6, 8, 10, 12] as const;

/** Cifra clave de cada problema: pregunta, respuestas que cuentan y explicación */
export const CIFRA_CLAVE: { q: number; desde: number; texto: string }[] = [
  { q: 5, desde: 1, texto: "tiene a alguien clave que se jubila en 5 años" },
  { q: 6, desde: 2, texto: "teclea un pedido tres veces o más hasta facturarlo" },
  { q: 8, desde: 2, texto: "tarda días o no puede saber el margen real de un pedido" },
  { q: 10, desde: 2, texto: "tardaría días o no podría reconstruir una pieza de hace 6 meses" },
  { q: 12, desde: 2, texto: "dice que nadie decide qué se le pide al sistema" },
];

/** Los tres titulares de "Así está la sala" */
export const TITULARES: { q: number; desde: number; texto: string }[] = [
  { q: 5, desde: 1, texto: "tiene a alguien clave que se jubila en los próximos 5 años" },
  { q: 6, desde: 2, texto: "teclea un pedido tres veces o más hasta facturarlo" },
  { q: 12, desde: 2, texto: "dice que nadie decide qué se le pide al sistema" },
];

/** "Empresas que ya usan IA": pregunta 4, respuestas "En algún proceso concreto" o "Tenemos un proyecto" */
export const IA = { q: 3, desde: 2 };

export const FASES: { t: string; min: string }[] = [
  { t: "Entrada y QR", min: "00" },
  { t: "Diagnóstico abierto", min: "05" },
  { t: "Resultados de la sala", min: "13" },
  { t: "El conocimiento en una cabeza", min: "23" },
  { t: "Datos que se teclean varias veces", min: "31" },
  { t: "Información que hay que pedir", min: "39" },
  { t: "Trazabilidad", min: "47" },
  { t: "Quién decide", min: "55" },
  { t: "Hoja de ruta y debate", min: "63" },
  { t: "Cierre", min: "85" },
];

export const PASOS_FOCO = [
  "El síntoma: lo que dice la sala",
  "Cómo llegamos a la causa",
  "Cómo diseñamos la solución",
  "Ejemplo en tres minutos",
];

/** Fases 3..7 son las de foco en un problema. Devuelve 0..4 o -1. */
export const problemaDeFase = (fase: number) => (fase >= 3 && fase <= 7 ? fase - 3 : -1);

export const MIN_RESPUESTAS = 5;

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
