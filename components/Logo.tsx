/* eslint-disable @next/next/no-img-element */
export function Logo({ blanco = false, alto = 13 }: { blanco?: boolean; alto?: number }) {
  return (
    <img
      src={blanco ? "/logo-blanco.png" : "/logo-tinta.png"}
      alt="Procesim"
      style={{ height: alto, width: "auto", display: "block", flexShrink: 0 }}
    />
  );
}
