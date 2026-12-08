"use client";
import { useState } from "react";
import { Logo } from "./Logo";
import { Num, usePolling } from "./hooks";
import { FASES, N_PASOS, op, PASOS_FOCO, problemaDeFase } from "@/lib/datos";

type EstadoMando = { fase: number; paso: number; empezados: number; terminados: number; emails: number };

export function Mando({ sesion }: { sesion: string }) {
  const { data, status, setData, recargar } = usePolling<EstadoMando>("/api/mando/estado", 2000);
  const [error, setError] = useState("");

  if (status === 401) return <Login sesion={sesion} alEntrar={recargar} />;

  const fase = data?.fase ?? 0;
  const paso = data?.paso ?? 0;

  const mover = async (f: number, p: number) => {
    if (!data) return;
    const previo = data;
    setData({ ...data, fase: f, paso: p }); // optimista
    setError("");
    try {
      const r = await fetch("/api/mando/fase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fase: f, paso: p }),
      });
      if (!r.ok) throw new Error();
    } catch {
      setData(previo);
      setError("No se ha podido cambiar de fase. Revisa la conexión.");
    }
  };

  const siguiente = () => {
    if (problemaDeFase(fase) >= 0 && paso < N_PASOS - 1) return mover(fase, paso + 1);
    if (fase < FASES.length - 1) return mover(fase + 1, 0);
  };
  const anterior = () => {
    if (problemaDeFase(fase) >= 0 && paso > 0) return mover(fase, paso - 1);
    if (fase > 0) return mover(fase - 1, problemaDeFase(fase - 1) >= 0 ? N_PASOS - 1 : 0);
  };

  return (
    <div className="mando">
      <div style={{ height: 60, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 20px", borderBottom: "1px solid var(--linea-osc)" }}>
        <Logo blanco />
        <span className="cond" style={{ fontSize: 14, color: "var(--gris-osc)" }}>Mando · {sesion}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", borderBottom: "1px solid var(--linea-osc)" }}>
        {[
          ["empezados", data?.empezados ?? 0, "var(--crema)"],
          ["terminados", data?.terminados ?? 0, "var(--crema)"],
          ["emails", data?.emails ?? 0, "var(--vivo)"],
        ].map(([t, n, c], i) => (
          <div key={t as string} style={{ padding: "14px 18px", borderRight: i < 2 ? "1px solid var(--linea-osc)" : 0, display: "flex", flexDirection: "column", gap: 2 }}>
            <span className="num" style={{ fontSize: 30, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.03em", color: c as string }}>
              <Num n={n as number} />
            </span>
            <span style={{ fontSize: 12, color: "var(--gris-osc)" }}>{t}</span>
          </div>
        ))}
      </div>
      {!data && <p style={{ padding: 20, color: "var(--gris-osc)" }}>{status >= 500 ? "Error al conectar con la base de datos." : "Cargando…"}</p>}
      {error && <p role="alert" style={{ margin: 0, padding: "10px 20px", color: "var(--vivo)", fontSize: 14 }}>{error}</p>}
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, padding: "12px 10px 0" }}>
        {FASES.map((f, i) => {
          const cls = i === fase ? "actual" : i < fase ? "pasada" : "";
          return (
            <div key={i}>
              <button className={`mando-fase ${cls}`} onClick={() => mover(i, 0)} disabled={!data}>
                <span className="op cond">{op(i + 1)}</span>
                <span style={{ flexGrow: 1, textAlign: "left" }}>{f.t}</span>
                <span className="cond" style={{ fontSize: 13, color: "var(--gris-osc)" }}>{f.min}′</span>
              </button>
              {i === fase && problemaDeFase(i) >= 0 && (
                <div style={{ display: "grid", gridTemplateColumns: `repeat(${N_PASOS}, 1fr)`, borderBottom: "1px solid var(--linea-osc)" }}>
                  {PASOS_FOCO.map((t, j) => (
                    <button
                      key={j}
                      onClick={() => mover(i, j)}
                      title={t}
                      className="cond"
                      style={{
                        height: 36, border: 0, borderRight: j < N_PASOS - 1 ? "1px solid var(--linea-osc)" : 0, fontSize: 13,
                        background: j === paso ? "var(--vivo)" : "transparent",
                        color: j === paso ? "var(--tinta)" : j < paso ? "#7e828a" : "var(--crema)",
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ position: "sticky", bottom: 0, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", borderTop: "1px solid var(--linea-osc)", background: "var(--tinta)" }}>
        <button onClick={anterior} disabled={!data} style={{ height: 64, border: 0, borderRight: "1px solid var(--linea-osc)", background: "transparent", color: "var(--crema)", fontSize: 16, fontWeight: 600 }}>
          ← Anterior
        </button>
        <button onClick={siguiente} disabled={!data} style={{ height: 64, border: 0, background: "var(--crema)", color: "var(--tinta)", fontSize: 16, fontWeight: 600 }}>
          Siguiente →
        </button>
      </div>
    </div>
  );
}

function Login({ sesion, alEntrar }: { sesion: string; alEntrar: () => void }) {
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const r = await fetch("/api/mando/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clave }),
      });
      if (r.ok) alEntrar();
      else setError("Clave incorrecta");
    } catch {
      setError("Sin conexión");
    } finally {
      setEnviando(false);
    }
  };
  return (
    <form className="mando" onSubmit={entrar} style={{ padding: "28px 20px", gap: 18 }}>
      <div><Logo blanco /></div>
      <div style={{ flexGrow: 1 }} />
      <h1 className="titular" style={{ fontSize: 34 }}>Mando del presentador</h1>
      <span className="cond" style={{ color: "var(--gris-osc)" }}>{sesion}</span>
      <label className="campo" style={{ color: "var(--crema)" }}>
        Clave
        <input type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
      </label>
      {error && <p role="alert" style={{ margin: 0, color: "var(--vivo)" }}>{error}</p>}
      <button className="btn" type="submit" disabled={enviando} style={{ background: "var(--crema)", color: "var(--tinta)" }}>
        Entrar →
      </button>
      <div style={{ flexGrow: 1 }} />
    </form>
  );
}
