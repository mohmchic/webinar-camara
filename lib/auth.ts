import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Acceso al mando: una clave compartida (PRESENTER_KEY) que se canjea por una
// cookie firmada, httpOnly, válida 14 horas. La clave nunca llega al navegador.

export const COOKIE = "mando";
const DURACION_S = 14 * 60 * 60;

function clave(): string {
  const k = process.env.PRESENTER_KEY;
  if (!k || k.length < 12) throw new Error("PRESENTER_KEY no está definida o es demasiado corta (mínimo 12 caracteres)");
  return k;
}

const firmar = (exp: number) => createHmac("sha256", clave()).update(`mando:${exp}`).digest("base64url");

function iguales(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function claveCorrecta(intento: string): boolean {
  const a = createHmac("sha256", "cmp").update(intento).digest();
  const b = createHmac("sha256", "cmp").update(clave()).digest();
  return timingSafeEqual(a, b);
}

export function nuevaCookie() {
  const exp = Math.floor(Date.now() / 1000) + DURACION_S;
  return { valor: `${exp}.${firmar(exp)}`, maxAge: DURACION_S };
}

export async function esPresentador(): Promise<boolean> {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return false;
  const [expS, firma] = v.split(".");
  const exp = Number(expS);
  if (!Number.isInteger(exp) || exp < Date.now() / 1000 || !firma) return false;
  try {
    return iguales(firma, firmar(exp));
  } catch {
    return false;
  }
}
