import "server-only";
import { NextResponse } from "next/server";

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });

/** Rechaza peticiones POST que vengan de otro origen (defensa extra contra CSRF). */
export function mismoOrigen(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // algunos navegadores no lo mandan en same-origin; la cookie es SameSite=Strict
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/** Lee JSON con límite de tamaño */
export async function leerJson(req: Request, max = 4096): Promise<unknown> {
  const txt = await req.text();
  if (txt.length > max) throw new Error("demasiado grande");
  return JSON.parse(txt);
}
