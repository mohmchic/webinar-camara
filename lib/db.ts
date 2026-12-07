import "server-only";
import postgres from "postgres";

// Conexiones directas a Postgres con roles de mínimo privilegio.
// No se usa ninguna clave de Supabase (ni anon ni service_role).

function conectar(url: string, max: number) {
  return postgres(url, {
    prepare: false, // necesario con el pooler de Supabase en modo transacción (puerto 6543)
    max,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url) ? false : "require",
  });
}

let sql: postgres.Sql | null = null;
let sqlErp: postgres.Sql | null = null;

/** Base de datos propia del autodiagnóstico (rol diagnostico_app) */
export function db(): postgres.Sql {
  if (!sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Falta la variable DATABASE_URL");
    sql = conectar(url, 3);
  }
  return sql;
}

/** Opcional: ERP, solo para insertar en public.web_leads (rol diagnostico_leads) */
export function dbErp(): postgres.Sql | null {
  const url = process.env.LEADS_DATABASE_URL;
  if (!url) return null;
  if (!sqlErp) sqlErp = conectar(url, 1);
  return sqlErp;
}
