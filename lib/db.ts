import "server-only";
import postgres from "postgres";

// Conexión directa a Postgres con el rol de mínimo privilegio `diagnostico_app`.
// No se usa la service_role key de Supabase en ningún sitio.
let sql: postgres.Sql | null = null;

export function db(): postgres.Sql {
  if (!sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Falta la variable DATABASE_URL");
    sql = postgres(url, {
      prepare: false, // necesario con el pooler de Supabase en modo transacción (puerto 6543)
      max: 3,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url) ? false : "require",
    });
  }
  return sql;
}
