"use client";
import { useEffect, useRef, useState } from "react";

/** Consulta una URL cada `ms` milisegundos (se pausa con la pestaña oculta). */
export function usePolling<T>(url: string | null, ms: number) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<number>(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!url) return;
    let vivo = true;
    let t: ReturnType<typeof setTimeout>;
    const cargar = async () => {
      if (document.visibilityState === "visible") {
        try {
          const r = await fetch(url, { cache: "no-store", credentials: "same-origin" });
          if (!vivo) return;
          setStatus(r.status);
          if (r.ok) setData((await r.json()) as T);
        } catch {
          /* red caída: se reintenta en el siguiente ciclo */
        }
      }
      if (vivo) t = setTimeout(cargar, ms);
    };
    cargar();
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [url, ms, tick]);
  return { data, status, setData, recargar: () => setTick((x) => x + 1) };
}

/** Número que se anima hasta su nuevo valor en ~0,7 s */
export function useNumeroAnimado(objetivo: number, ms = 700) {
  const [v, setV] = useState(objetivo);
  const desde = useRef(objetivo);
  useEffect(() => {
    const inicio = performance.now();
    const a = desde.current;
    let raf = 0;
    const paso = (now: number) => {
      const p = Math.min(1, (now - inicio) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      const x = Math.round(a + (objetivo - a) * e);
      setV(x);
      desde.current = x;
      if (p < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [objetivo, ms]);
  return v;
}

export function Num({ n, sufijo = "" }: { n: number; sufijo?: string }) {
  const v = useNumeroAnimado(n);
  return (
    <>
      {v}
      {sufijo}
    </>
  );
}
