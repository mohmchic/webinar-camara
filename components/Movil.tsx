"use client";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { usePolling } from "./hooks";
import {
  ACCIONES, calcular, completas, FASE_CIERRE, N_PREGUNTAS, op, PREGUNTA_FOCO, PREGUNTAS, PROBLEMAS, PROBLEMAS_DESC,
  problemaDeFase,
  type Respuestas,
} from "@/lib/datos";

type Pantalla = "inicio" | "pregunta" | "resultado" | "email" | "fin";
type Guardado = { participante: string; respuestas: Respuestas; idx: number; pantalla: Pantalla; lead: boolean };

const LETRAS = ["A", "B", "C", "D", "E"];

function nuevo(): Guardado {
  return {
    participante: crypto.randomUUID(),
    respuestas: Array(N_PREGUNTAS).fill(null),
    idx: 0,
    pantalla: "inicio",
    lead: false,
  };
}

async function guardarRespuestas(participante: string, respuestas: Respuestas) {
  for (let intento = 0; intento < 3; intento++) {
    try {
      const r = await fetch("/api/respuesta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participante, respuestas }),
      });
      if (r.ok || r.status < 500) return r.ok;
    } catch {
      /* reintento */
    }
    await new Promise((res) => setTimeout(res, 800 * (intento + 1)));
  }
  return false;
}

export function Movil({
  sesion, cabecera, privacidad, kit,
}: { sesion: string; cabecera: string; privacidad: string; kit: string | null }) {
  // v2: preguntas reordenadas (Dependencia, Visibilidad, Duplicidad, Rastro, Gobierno). Ignora progresos antiguos.
  const clave = `diagnostico:v2:${sesion}`;
  const [g, setG] = useState<Guardado | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Carga/guarda el progreso en el propio móvil (anónimo, sin cookies)
  useEffect(() => {
    let s: Guardado | null = null;
    try {
      const raw = localStorage.getItem(clave);
      if (raw) s = JSON.parse(raw);
    } catch {}
    if (!s || !Array.isArray(s.respuestas) || s.respuestas.length !== N_PREGUNTAS) s = nuevo();
    setG(s);
  }, [clave]);
  useEffect(() => {
    if (g) localStorage.setItem(clave, JSON.stringify(g));
  }, [g, clave]);
  useEffect(() => () => {
    if (temporizador.current) clearTimeout(temporizador.current);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [g?.pantalla, g?.idx]);

  if (!g) return <div className="movil" />;

  const ir = (p: Partial<Guardado>) => setG((x) => (x ? { ...x, ...p } : x));

  const elegir = (i: number) => {
    const respuestas = [...g.respuestas];
    respuestas[g.idx] = i;
    ir({ respuestas });
    guardarRespuestas(g.participante, respuestas);
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => {
      setG((x) => {
        if (!x) return x;
        if (x.idx < N_PREGUNTAS - 1) return { ...x, idx: x.idx + 1 };
        // Tras la última: si falta alguna, vuelve a la primera sin responder
        const falta = x.respuestas.findIndex((v) => v === null);
        return falta >= 0 ? { ...x, idx: falta } : { ...x, pantalla: "resultado" };
      });
    }, 240);
  };

  const barra = (
    <div className="movil-barra">
      <Logo />
      <span className="cond">{cabecera}</span>
    </div>
  );

  if (g.pantalla === "inicio")
    return (
      <div className="movil">
        {barra}
        <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", padding: "28px 20px 20px", gap: 20 }}>
          <div style={{ height: 40 }} />
          <h1 className="titular" style={{ fontSize: 34 }}>¿Qué pasa el día que se jubila quien lo sabe todo?</h1>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: "var(--cuerpo)" }}>
            14 preguntas sobre tu empresa. Ves tu resultado al momento y después lo comparamos con el resto de la sala. Es anónimo.
          </p>
          <div style={{ flexGrow: 1 }} />
          <button className="btn" onClick={() => ir({ pantalla: completas(g.respuestas) ? "resultado" : "pregunta" })}>
            Empezar el diagnóstico <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    );

  if (g.pantalla === "pregunta") {
    const q = PREGUNTAS[g.idx];
    const pct = Math.round(((g.idx + 1) / N_PREGUNTAS) * 100);
    return (
      <div className="movil">
        {barra}
        <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", padding: "20px 20px 12px", gap: 14 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ height: 3, background: "var(--linea)", position: "relative" }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, background: "var(--vivo)", transition: "width 0.3s ease", width: `${pct}%` }} />
            </div>
            <div className="cond" style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
              <span style={{ color: "var(--oxido)" }}>
                {q.prob ? `${op(q.prob)} · ${PROBLEMAS[q.prob - 1]}` : "OP 00 · Tu empresa"}
              </span>
              <span style={{ color: "var(--gris)" }}>{String(g.idx + 1).padStart(2, "0")}/{N_PREGUNTAS}</span>
            </div>
          </div>
          <h1 style={{ margin: "8px 0 4px", fontSize: 26, lineHeight: 1.12, fontWeight: 700, letterSpacing: "-0.03em" }}>{q.texto}</h1>
          <div style={{ display: "flex", flexDirection: "column", borderTop: "1px solid var(--tinta)" }} role="radiogroup" aria-label={q.texto}>
            {q.opts.map((t, i) => {
              const on = g.respuestas[g.idx] === i;
              return (
                <button key={i} className={`opcion${on ? " on" : ""}`} role="radio" aria-checked={on} onClick={() => elegir(i)}>
                  <span className="letra cond">{LETRAS[i]}</span>
                  <span style={{ flexGrow: 1 }}>{t}</span>
                </button>
              );
            })}
          </div>
          <div style={{ flexGrow: 1 }} />
          <button
            className="btn-texto"
            style={{ alignSelf: "flex-start" }}
            onClick={() => (g.idx > 0 ? ir({ idx: g.idx - 1 }) : ir({ pantalla: "inicio" }))}
          >
            ← Anterior
          </button>
        </div>
      </div>
    );
  }

  const res = calcular(g.respuestas);

  if (g.pantalla === "resultado")
    return (
      <div className="movil">
        {barra}
        <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", padding: "20px 20px 16px", gap: 16 }}>
          <div className="ficha">
            <div className="ficha-cab" style={{ padding: "10px 14px", fontSize: 14 }}>Tu resultado</div>
            <div style={{ padding: "16px 14px 10px", display: "flex", alignItems: "flex-end", justifyContent: "space-between", borderBottom: "1px solid var(--linea)" }}>
              <span style={{ fontSize: 14, lineHeight: 1.4, color: "var(--cuerpo)", maxWidth: 170 }}>Índice de dependencia, sobre 100</span>
              <span className="num" style={{ fontSize: 60, lineHeight: 0.9, fontWeight: 700, letterSpacing: "-0.04em", color: "var(--oxido)" }}>{res.indice}</span>
            </div>
            {PROBLEMAS.map((p, i) => (
              <div key={p} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: "1px solid var(--linea)" }}>
                <span className="cond" style={{ fontSize: 13, color: "var(--oxido)", width: 38, flexShrink: 0 }}>{op(i + 1)}</span>
                <span style={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.25 }}>{p}</span>
                  <span style={{ fontSize: 12, lineHeight: 1.3, color: "var(--gris2)" }}>{PROBLEMAS_DESC[i]}</span>
                </span>
                <span className={`nivel ${res.niveles[i]}`}>{res.niveles[i]}</span>
              </div>
            ))}
            <div style={{ padding: "12px 14px 14px", display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="cond" style={{ fontSize: 13, color: "var(--gris)" }}>Empieza por aquí</span>
              <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>{PROBLEMAS[res.principal]}</span>
              <span style={{ fontSize: 14, lineHeight: 1.55, color: "var(--cuerpo)" }}>Mañana, sin gastar nada: {ACCIONES[res.principal]}</span>
            </div>
          </div>
          {!g.lead && (
            <button className="btn" onClick={() => ir({ pantalla: "email" })}>
              Recibir el informe y las herramientas <span aria-hidden="true">→</span>
            </button>
          )}
          <button className="btn-texto" style={{ alignSelf: "center" }} onClick={() => ir({ pantalla: "fin" })}>
            {g.lead ? "Continuar" : "Ahora no"}
          </button>
        </div>
      </div>
    );

  if (g.pantalla === "email")
    return (
      <div className="movil">
        {barra}
        <FormularioEmail
          participante={g.participante}
          privacidad={privacidad}
          alEnviar={() => ir({ lead: true, pantalla: "fin" })}
          alVolver={() => ir({ pantalla: "resultado" })}
        />
      </div>
    );

  return <Final respuestas={g.respuestas} kit={kit} />;
}

function FormularioEmail({
  participante, privacidad, alEnviar, alVolver,
}: { participante: string; privacidad: string; alEnviar: () => void; alVolver: () => void }) {
  const [nombre, setNombre] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [email, setEmail] = useState("");
  const [informe, setInforme] = useState(true);
  const [contacto, setContacto] = useState(false);
  const [web, setWeb] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!informe) {
      setError("Marca la primera casilla para que podamos enviarte el informe.");
      return;
    }
    setEnviando(true);
    setError("");
    try {
      const r = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participante, nombre, empresa, email, informe, contacto, web }),
      });
      if (r.ok) return alEnviar();
      const d = await r.json().catch(() => ({}));
      setError(d.error || "No se ha podido enviar. Inténtalo de nuevo.");
    } catch {
      setError("Sin conexión. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} style={{ flexGrow: 1, display: "flex", flexDirection: "column", padding: "24px 20px 20px", gap: 14 }}>
      <h1 className="titular" style={{ fontSize: 28, lineHeight: 1.06 }}>Te lo enviamos esta noche</h1>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: "var(--cuerpo)" }}>
        Tu informe, la hoja de ruta a 30, 60 y 90 días y las 4 herramientas.
      </p>
      <label className="campo">Nombre
        <input type="text" required maxLength={120} autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </label>
      <label className="campo">Empresa
        <input type="text" required maxLength={160} autoComplete="organization" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
      </label>
      <label className="campo">Email
        <input type="email" required maxLength={160} autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="honeypot" aria-hidden="true">Web
        <input type="text" tabIndex={-1} autoComplete="off" value={web} onChange={(e) => setWeb(e.target.value)} />
      </label>
      <label className="casilla" style={{ paddingTop: 4 }}>
        <input type="checkbox" checked={informe} onChange={(e) => setInforme(e.target.checked)} />
        Quiero recibir mi informe y las herramientas por email.
      </label>
      <label className="casilla">
        <input type="checkbox" checked={contacto} onChange={(e) => setContacto(e.target.checked)} />
        Acepto que Procesim me contacte para revisar mis resultados. Es opcional.
      </label>
      <a href={privacidad} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, color: "var(--cuerpo)" }}>Política de privacidad</a>
      {error && <p role="alert" style={{ margin: 0, fontSize: 14, color: "var(--oxido)" }}>{error}</p>}
      <div style={{ flexGrow: 1 }} />
      <button className="btn" type="submit" disabled={enviando}>{enviando ? "Enviando…" : "Enviar →"}</button>
      <button className="btn-texto" type="button" style={{ alignSelf: "center" }} onClick={alVolver}>← Volver al resultado</button>
    </form>
  );
}

type EstadoFase = { fase: number };

function Final({ respuestas, kit }: { respuestas: Respuestas; kit: string | null }) {
  const { data } = usePolling<EstadoFase>("/api/estado", 3000);
  const p = data ? problemaDeFase(data.fase) : -1;
  const cierre = (data?.fase ?? 0) >= FASE_CIERRE;
  const res = calcular(respuestas);

  return (
    <div className="movil" style={{ background: "var(--tinta)", color: "var(--crema)" }}>
      <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", padding: "28px 20px", gap: 18 }}>
        <div><Logo blanco /></div>
        <div style={{ flexGrow: 1 }} />
        {cierre ? (
          <>
            <h1 className="titular" style={{ fontSize: 42, lineHeight: 1.02, letterSpacing: "-0.04em" }}>Gracias por venir.</h1>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: "#B7BAC0" }}>
              Empieza por {PROBLEMAS[res.principal].toLowerCase()}: {ACCIONES[res.principal]}
            </p>
            {kit && (
              <a className="btn" href={kit} target="_blank" rel="noopener noreferrer" style={{ background: "var(--crema)", color: "var(--tinta)", textDecoration: "none" }}>
                Descargar el kit <span aria-hidden="true">→</span>
              </a>
            )}
          </>
        ) : p < 0 ? (
          <>
            <h1 className="titular" style={{ fontSize: 42, lineHeight: 1.02, letterSpacing: "-0.04em" }}>Ahora, mira la pantalla.</h1>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: "#B7BAC0" }}>
              Vemos los datos de toda la sala. Durante la charla, aquí aparecerá tu respuesta a cada problema.
            </p>
          </>
        ) : (
          <>
            <span className="cond" style={{ fontSize: 15, color: "var(--vivo)" }}>{op(p + 1)} · Problema 0{p + 1} de 05</span>
            <h1 className="titular" style={{ fontSize: 34, lineHeight: 1.04, letterSpacing: "-0.04em" }}>{PROBLEMAS[p]}</h1>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.4, color: "#B7BAC0" }}>{PROBLEMAS_DESC[p]}</p>
            <div style={{ borderTop: "1px solid var(--crema)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "14px 0", borderBottom: "1px solid var(--linea-osc)" }}>
                <span style={{ fontSize: 15, color: "#B7BAC0" }}>Tu nivel</span>
                <span
                  className="nivel"
                  style={
                    res.niveles[p] === "Alto"
                      ? { background: "var(--oxido)", color: "#fff" }
                      : res.niveles[p] === "Medio"
                        ? { border: "1px solid var(--crema)", color: "var(--crema)" }
                        : { border: "1px solid #4a4e55", color: "#9EA2A8" }
                  }
                >
                  {res.niveles[p]}
                </span>
              </div>
              <div style={{ padding: "14px 0", borderBottom: "1px solid var(--linea-osc)", display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 14, color: "#B7BAC0" }}>«{PREGUNTAS[PREGUNTA_FOCO[p]].texto}»</span>
                <span style={{ fontSize: 18, fontWeight: 600 }}>
                  {PREGUNTAS[PREGUNTA_FOCO[p]].opts[respuestas[PREGUNTA_FOCO[p]] ?? 0]}
                </span>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55, color: "var(--crema)" }}>
              <span className="cond" style={{ color: "var(--vivo)", fontSize: 14, display: "block", marginBottom: 4 }}>Mañana, sin gastar nada</span>
              {ACCIONES[p].charAt(0).toUpperCase() + ACCIONES[p].slice(1)}
            </p>
          </>
        )}
        <div style={{ flexGrow: 1 }} />
      </div>
    </div>
  );
}
