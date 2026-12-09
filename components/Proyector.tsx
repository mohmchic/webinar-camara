"use client";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { Num, usePolling } from "./hooks";
import {
  CIFRA_CLAVE, FASE_CIERRE, FASES, MIN_RESPUESTAS, op, PASOS_FOCO, PREGUNTA_FOCO, PREGUNTAS, PROBLEMAS, PROBLEMAS_DESC,
  problemaDeFase, TITULARES,
} from "@/lib/datos";
import type { EstadoPublico, Sala } from "@/lib/agregados";

/** Escala el lienzo de 1600×900 para que quepa en cualquier pantalla */
function useEscala() {
  const [s, setS] = useState(1);
  useEffect(() => {
    const f = () => setS(Math.min(window.innerWidth / 1600, window.innerHeight / 900));
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return s;
}

/** Datos ficticios para pruebas: se activan con /proyector?demo=1 (solo en el navegador, no toca la base de datos) */
function salaDemo(): Sala {
  const n = 24;
  return {
    n,
    riesgoAlto: [14, 9, 11, 17, 6],
    titulares: [15, 18, 12],
    ia: 8,
    foco: PREGUNTA_FOCO.map((q) => {
      const k = PREGUNTAS[q].opts.length;
      const base = [2, 4, 8, 6, 4, 3, 2].slice(0, k);
      const suma = base.reduce((a, b) => a + b, 0);
      const r = base.map((v) => Math.round((v * n) / suma));
      r[k - 1] += n - r.reduce((a, b) => a + b, 0); // cuadra el total
      return r;
    }),
    clave: [13, 16, 10, 18, 7],
  };
}

type Kit = { qrSvg: string; dominio: string } | null;

export function Proyector({ qrSvg, dominio, fecha, kit }: { qrSvg: string; dominio: string; fecha: string; kit: Kit }) {
  const { data: real, status } = usePolling<EstadoPublico>("/api/estado", 1500);
  const [demo, setDemo] = useState(false);
  useEffect(() => setDemo(new URLSearchParams(window.location.search).has("demo")), []);
  const data = real && demo && !real.sala ? { ...real, terminados: Math.max(real.terminados, 24), sala: salaDemo() } : real;
  const escala = useEscala();
  const fase = data?.fase ?? 0;
  const oscuro = fase === FASE_CIERRE;

  let contenido: React.ReactNode;
  if (!data) contenido = <Aviso texto={status >= 400 ? "No se puede conectar con la sesión." : "Conectando…"} />;
  else if (fase <= 1) contenido = <Entrada e={data} qrSvg={qrSvg} dominio={dominio} fecha={fecha} contadores={fase === 1} />;
  else if (problemaDeFase(fase) >= 0) contenido = <Foco e={data} p={problemaDeFase(fase)} />;
  else if (fase >= FASE_CIERRE) contenido = <Cierre kit={kit} />;
  // Resultados, y también de fondo en Agentes, Hoja de ruta y Debate (normalmente se ven las diapositivas)
  else contenido = <Resultados e={data} />;

  return (
    <div className={`proyector-marco${oscuro ? " oscuro" : ""}`}>
      <div className="proyector" style={{ transform: `translate(-50%, -50%) scale(${escala})` }}>
        {contenido}
      </div>
    </div>
  );
}

function Barra({ children }: { children: React.ReactNode }) {
  return (
    <div className="proy-barra">
      <Logo alto={20} />
      {children}
    </div>
  );
}

function BarraFase({ etiqueta, e }: { etiqueta: string; e: EstadoPublico }) {
  return (
    <Barra>
      <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
        <span className="cond" style={{ fontSize: 18, color: "var(--oxido)" }}>{etiqueta}</span>
        <span style={{ fontSize: 18, color: "var(--cuerpo)" }}>
          <Num n={e.terminados} /> {e.terminados === 1 ? "respuesta" : "respuestas"}
        </span>
      </div>
    </Barra>
  );
}

/** "11 de 20": cifras absolutas, no porcentajes */
function DeN({ v, n, tam }: { v: number; n: number; tam: number }) {
  return (
    <>
      <Num n={v} />
      <span style={{ fontSize: Math.round(tam * 0.5), fontWeight: 500, letterSpacing: "-0.01em" }}> de {n}</span>
    </>
  );
}

function Aviso({ texto }: { texto: string }) {
  return (
    <>
      <Barra><span /></Barra>
      <div style={{ flexGrow: 1, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, color: "var(--gris2)" }}>{texto}</div>
    </>
  );
}

/** Mientras no haya 5 respuestas terminadas no se enseña ningún dato (privacidad) */
function Esperando({ e }: { e: EstadoPublico }) {
  return (
    <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18 }}>
      <span className="num" style={{ fontSize: 104, fontWeight: 700, letterSpacing: "-0.05em", color: "var(--oxido)", lineHeight: 0.9 }}>
        <Num n={e.terminados} /> / {MIN_RESPUESTAS}
      </span>
      <span style={{ fontSize: 22, color: "var(--cuerpo)" }}>Enseñamos los datos de la sala cuando hayan terminado al menos {MIN_RESPUESTAS} personas.</span>
    </div>
  );
}

function Entrada({ e, qrSvg, dominio, fecha, contadores }: { e: EstadoPublico; qrSvg: string; dominio: string; fecha: string; contadores: boolean }) {
  const pasos = ["Escanea el código", "Responde 14 preguntas de un toque", "Mira tu resultado y luego esta pantalla"];
  return (
    <>
      <Barra><span style={{ fontSize: 18, color: "var(--cuerpo)" }}>{fecha}</span></Barra>
      <div style={{ flexGrow: 1, display: "flex", padding: "64px 72px 56px", gap: 88 }}>
        <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 28 }}>
          <h1 className="titular" style={{ fontSize: 84, lineHeight: 1.02, letterSpacing: "-0.04em" }}>Saca el móvil.<br />Son tres minutos.</h1>
          <div style={{ flexGrow: 1 }} />
          <div style={{ borderTop: "1px solid var(--tinta)" }}>
            {pasos.map((t, i) => (
              <div key={t} className="fila-op">
                <span className="op cond">{op(i + 1)}</span>
                <span style={{ flexGrow: 1 }}>{t}</span>
                <span style={{ color: "var(--gris)" }}>→</span>
              </div>
            ))}
          </div>
        </div>
        <div className="ficha" style={{ width: 520, flexShrink: 0, display: "flex", flexDirection: "column" }}>
          <div className="ficha-cab" style={{ padding: "14px 22px", fontSize: 18 }}>Autodiagnóstico</div>
          <div style={{ flexGrow: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 24 }}>
            <div
              style={{ width: 330, height: 330, border: "1px solid var(--tinta)", background: "#fff", padding: 18 }}
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <span style={{ fontSize: 22, fontWeight: 600 }}>{dominio}</span>
          </div>
          {contadores && (
            <div style={{ display: "flex", borderTop: "1px solid var(--linea)" }}>
              <div style={{ flex: 1, padding: "16px 22px", borderRight: "1px solid var(--linea)", display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 15, color: "var(--gris2)" }}>Han empezado</span>
                <span className="num" style={{ fontSize: 52, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.04em", color: "var(--oxido)" }}><Num n={e.empezados} /></span>
              </div>
              <div style={{ flex: 1, padding: "16px 22px", display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 15, color: "var(--gris2)" }}>Han terminado</span>
                <span className="num" style={{ fontSize: 52, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.04em" }}><Num n={e.terminados} /></span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function Resultados({ e }: { e: EstadoPublico }) {
  return (
    <>
      <BarraFase etiqueta={FASES[e.fase]?.t ?? ""} e={e} />
      {e.sala ? <ResultadosSala s={e.sala} /> : <Esperando e={e} />}
    </>
  );
}

function ResultadosSala({ s }: { s: Sala }) {
  const max = Math.max(1, s.n);
  const iMax = s.riesgoAlto.indexOf(Math.max(...s.riesgoAlto));
  const ia: [string, React.ReactNode][] = [
    ["Esta sala", <DeN v={s.ia} n={s.n} tam={26} />],
    ["Euskadi", "17,4 %"],
    ["España", "33,6 %"],
  ];
  return (
    <div style={{ flexGrow: 1, display: "flex", padding: "56px 72px", gap: 80 }}>
      <div style={{ width: 620, flexShrink: 0, display: "flex", flexDirection: "column", gap: 24 }}>
        <h1 className="titular" style={{ fontSize: 72, lineHeight: 1.02, letterSpacing: "-0.04em" }}>Así está la sala</h1>
        <div style={{ borderTop: "1px solid var(--tinta)", marginTop: 8 }}>
          {TITULARES.map((t, i) => (
            <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 24, padding: "18px 0", borderBottom: "1px solid var(--linea)" }}>
              <span className="num" style={{ fontSize: 48, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.04em", color: "var(--oxido)", width: 180, flexShrink: 0, whiteSpace: "nowrap" }}>
                <DeN v={s.titulares[i]} n={s.n} tam={48} />
              </span>
              <span style={{ fontSize: 21, lineHeight: 1.4 }}>{t.texto}</span>
            </div>
          ))}
        </div>
        <div style={{ flexGrow: 1 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 17, fontWeight: 600 }}>Empresas que ya usan IA</span>
          <div style={{ display: "flex", border: "1px solid var(--linea-input)", background: "var(--papel)" }}>
            {ia.map(([n, v], i) => (
              <div key={n} style={{ flex: 1, padding: "12px 18px", display: "flex", flexDirection: "column", gap: 2, borderRight: i < 2 ? "1px solid var(--linea-input)" : 0 }}>
                <span style={{ fontSize: 15, color: "var(--gris2)" }}>{n}</span>
                <span className="num" style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.03em" }}>{v}</span>
              </div>
            ))}
          </div>
          <span style={{ fontSize: 13, color: "var(--gris2)" }}>Eustat: empresas vascas de 10 o más empleados, 2025. INE: España, primer trimestre de 2026.</span>
        </div>
      </div>
      <div className="ficha" style={{ flexGrow: 1, display: "flex", flexDirection: "column" }}>
        <div className="ficha-cab" style={{ padding: "14px 24px", fontSize: 18, display: "flex", justifyContent: "space-between" }}>
          <span>Riesgo alto, por problema</span>
          <span className="cond" style={{ color: "var(--gris-osc)" }}>Personas, de {s.n}</span>
        </div>
        <div style={{ flexGrow: 1, display: "flex", alignItems: "flex-end", gap: 28, padding: "32px 36px 0", borderBottom: "1px solid var(--tinta)", margin: "0 24px" }}>
          {s.riesgoAlto.map((v, i) => {
            const c = i === iMax ? "var(--oxido)" : "var(--tinta)";
            return (
              <div key={i} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: 10 }}>
                <span className="num" style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em", color: c }}><Num n={v} /></span>
                <div className="anima-h" style={{ width: "72%", height: Math.round((v / max) * 340), background: c }} />
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 28, padding: "14px 60px 24px" }}>
          {PROBLEMAS.map((n, i) => (
            <div key={n} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4, textAlign: "center" }}>
              <span className="cond" style={{ fontSize: 15, color: "var(--oxido)" }}>{op(i + 1)}</span>
              <span style={{ fontSize: 15, lineHeight: 1.3, fontWeight: 500 }}>{n}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Foco({ e, p }: { e: EstadoPublico; p: number }) {
  const q = PREGUNTAS[PREGUNTA_FOCO[p]];
  const reparto = e.sala?.foco[p] ?? [];
  const maxR = Math.max(1, e.sala?.n ?? 1);
  const n = q.opts.length;
  return (
    <>
      <BarraFase etiqueta={`${op(p + 1)} · Problema 0${p + 1} de 05`} e={e} />
      <div style={{ flexGrow: 1, display: "flex", padding: "56px 72px", gap: 80 }}>
        <div style={{ width: 640, flexShrink: 0, display: "flex", flexDirection: "column", gap: 28 }}>
          <h1 className="titular" style={{ fontSize: 96, lineHeight: 1, letterSpacing: "-0.04em" }}>{PROBLEMAS[p]}</h1>
          <p style={{ margin: 0, fontSize: 30, lineHeight: 1.25, color: "var(--cuerpo)" }}>{PROBLEMAS_DESC[p]}</p>
          <div style={{ flexGrow: 1 }} />
          <div style={{ borderTop: "1px solid var(--tinta)" }}>
            {PASOS_FOCO.map((t, i) => {
              const on = i === e.paso;
              const hecho = i < e.paso;
              return (
                <div
                  key={t}
                  style={{
                    display: "flex", alignItems: "center", gap: 24, padding: "20px 16px", margin: "0 -16px",
                    borderBottom: "1px solid var(--linea)", fontSize: 24, transition: "background 0.3s, color 0.3s",
                    ...(on ? { background: "var(--tinta)", color: "var(--crema)", fontWeight: 600 } : { color: hecho ? "var(--gris)" : "var(--tinta)" }),
                  }}
                >
                  <span className="cond" style={{ width: 60, fontSize: 18, color: on ? "var(--vivo)" : "var(--oxido)" }}>{String(i + 1).padStart(2, "0")}</span>
                  <span style={{ flexGrow: 1 }}>{t}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="ficha" style={{ flexGrow: 1, display: "flex", flexDirection: "column" }}>
          <div className="ficha-cab" style={{ padding: "14px 24px", fontSize: 18 }}>«{q.texto}»</div>
          {e.sala ? (
            <>
              <div style={{ padding: "24px 28px 8px", display: "flex", flexDirection: "column" }}>
                {q.opts.map((t, i) => {
                  const caliente = i >= n - 2; // las dos respuestas de más riesgo
                  const c = caliente ? "var(--oxido)" : "var(--tinta)";
                  return (
                    <div key={t} style={{ display: "flex", alignItems: "center", gap: 18, padding: "12px 0", borderBottom: "1px solid var(--linea)" }}>
                      <span style={{ fontSize: 18, width: 250, flexShrink: 0 }}>{t}</span>
                      <div style={{ flexGrow: 1, height: 22, position: "relative" }}>
                        <div className="anima-w" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(reparto[i] / maxR) * 100}%`, background: c }} />
                      </div>
                      <span className="num" style={{ width: 72, textAlign: "right", fontSize: 26, fontWeight: 700, letterSpacing: "-0.03em", color: c }}>
                        <Num n={reparto[i]} />
                      </span>
                    </div>
                  );
                })}
              </div>
              <div style={{ flexGrow: 1 }} />
              <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "0 28px 28px" }}>
                <span className="num" style={{ fontSize: 104, lineHeight: 0.9, fontWeight: 700, letterSpacing: "-0.05em", color: "var(--oxido)" }}>
                  <DeN v={e.sala.clave[p]} n={e.sala.n} tam={104} />
                </span>
                <span style={{ fontSize: 17, color: "var(--cuerpo)" }}>{CIFRA_CLAVE[p].texto}</span>
              </div>
            </>
          ) : (
            <Esperando e={e} />
          )}
        </div>
      </div>
    </>
  );
}

function Cierre({ kit }: { kit: Kit }) {
  return (
    <div style={{ flexGrow: 1, background: "var(--tinta)", display: "flex", alignItems: "center", justifyContent: "center", gap: 120 }}>
      <div><Logo blanco alto={40} /></div>
      {kit && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, color: "var(--crema)" }}>
          <span className="cond" style={{ fontSize: 22, color: "var(--vivo)" }}>El kit</span>
          <div style={{ width: 300, height: 300, background: "#fff", padding: 18 }} dangerouslySetInnerHTML={{ __html: kit.qrSvg }} />
          <span style={{ fontSize: 22, fontWeight: 600 }}>{kit.dominio}</span>
        </div>
      )}
    </div>
  );
}
