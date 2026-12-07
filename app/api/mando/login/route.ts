import { z } from "zod";
import { claveCorrecta, COOKIE, nuevaCookie } from "@/lib/auth";
import { json, leerJson, mismoOrigen } from "@/lib/http";

const Body = z.object({ clave: z.string().min(1).max(200) });

export async function POST(req: Request) {
  if (!mismoOrigen(req)) return json({ error: "origen no permitido" }, 403);
  let body;
  try {
    body = Body.parse(await leerJson(req, 1024));
  } catch {
    return json({ error: "Clave incorrecta" }, 400);
  }
  if (!claveCorrecta(body.clave)) {
    await new Promise((r) => setTimeout(r, 800)); // frena los intentos por fuerza bruta
    return json({ error: "Clave incorrecta" }, 401);
  }
  const { valor, maxAge } = nuevaCookie();
  const res = json({ ok: true });
  res.cookies.set(COOKIE, valor, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
  });
  return res;
}
