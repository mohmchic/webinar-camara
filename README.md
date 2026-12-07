# Autodiagnóstico en directo · Cámara de Álava

App de la jornada: el **móvil** de cada asistente, el **mando** del presentador y el **proyector**, conectados a la misma sesión (`camara-1012`).

| Ruta | Quién la abre |
| --- | --- |
| `/` | Asistentes (es la dirección del QR) |
| `/proyector` | El ordenador del proyector, a pantalla completa (F11) |
| `/mando` | Beñat y Moha, con la clave del presentador |

Next.js 16 en Vercel, con Postgres de Supabase (proyecto **erp**, eu-central-1). Los leads se guardan en `public.web_leads`.

## Seguridad

- **Sin claves de Supabase en la app.** No se usa ni la `anon` ni la `service_role`. La app se conecta con un rol propio, `diagnostico_app`, que solo puede:
  - leer y escribir en el esquema `diagnostico` (sesiones y respuestas),
  - **insertar** en `public.web_leads`, siempre con `status = 'nuevo'`. No puede leer, editar ni borrar leads.
  - No tiene acceso a ninguna otra tabla del ERP.
- El esquema `diagnostico` no está expuesto en la API REST de Supabase, y `anon`/`authenticated` no tienen permisos sobre él.
- Todo el acceso a la base de datos pasa por las rutas de servidor (`app/api/*`). El navegador nunca se conecta a Supabase.
- El proyector y los móviles solo reciben **datos agregados**, y nada hasta que hay al menos 5 respuestas terminadas.
- El resultado que va al lead se recalcula en el servidor (no se confía en lo que manda el móvil). Solo se admite un lead por participante.
- El mando se protege con una clave (`PRESENTER_KEY`) que se canjea por una cookie firmada `httpOnly` + `SameSite=Strict` de 14 h.
- Validación estricta de entradas (zod + restricciones en la base de datos), honeypot antibots, comprobación de origen en los POST, límite de 600 participantes por sesión y cabeceras de seguridad (CSP, HSTS, `X-Frame-Options`, `noindex`).

## Puesta en marcha (15 minutos)

### 1. Supabase

1. En el **SQL Editor** del proyecto *erp*, ejecuta `supabase/migrations/20261207000000_diagnostico.sql`. Crea el esquema `diagnostico`, el rol `diagnostico_app` (sin contraseña), sus permisos y la sesión `camara-1012`.
2. Genera una contraseña en tu ordenador (solo letras y números, para no tener que codificarla en la URL):
   ```bash
   openssl rand -hex 24
   ```
3. Asígnala en el SQL Editor (no queda en el historial de migraciones):
   ```sql
   alter role diagnostico_app password 'LA_CONTRASEÑA';
   ```
4. Copia la cadena de conexión: botón **Connect** → **Transaction pooler** (puerto 6543). Cambia el usuario `postgres.keejimxmqgjthqvzcxhz` por `diagnostico_app.keejimxmqgjthqvzcxhz` y pon la contraseña:
   ```
   postgresql://diagnostico_app.keejimxmqgjthqvzcxhz:LA_CONTRASEÑA@aws-0-eu-central-1.pooler.supabase.com:6543/postgres
   ```
   (Usa el host que te dé el panel; puede ser `aws-0-…` o `aws-1-…`.)

### 2. Vercel

1. **Add New → Project** → importa `mohmchic/webinar-camara`. No hay que tocar nada del build.
2. En **Environment Variables**:

   | Variable | Valor |
   | --- | --- |
   | `DATABASE_URL` | la cadena del paso 1.4 |
   | `PRESENTER_KEY` | una clave larga para el mando (mínimo 12 caracteres) |
   | `SESSION_CODE` | `camara-1012` |
   | `NEXT_PUBLIC_SITE_URL` | `https://diagnostico.procesim.com` (lo que codifica el QR) |
   | `NEXT_PUBLIC_PRIVACY_URL` | la URL de la política de privacidad de Procesim |

   Opcionales: `MOBILE_HEADER` (por defecto "Cámara de Álava · 10.12") y `PROJECTOR_HEADER` (por defecto "Cámara de Álava · 10 de diciembre").
3. **Deploy**. Las funciones corren en Frankfurt (`fra1`, en `vercel.json`), junto a la base de datos.
4. En **Settings → Domains**, añade `diagnostico.procesim.com` y crea en el DNS el CNAME que indique Vercel.

### 3. Prueba antes de la jornada

1. Abre `/proyector` en un ordenador y `/mando` en el móvil.
2. Haz el diagnóstico desde 5 móviles (o pestañas de incógnito): los contadores suben y, a partir de 5, salen los datos.
3. Mueve las fases desde el mando y comprueba que el proyector cambia.
4. Envía un email de prueba y comprueba que aparece en `web_leads` (página `autodiagnostico/camara-1012`).
5. Borra las pruebas:
   ```sql
   delete from diagnostico.respuestas where sesion = 'camara-1012';
   update diagnostico.sesiones set fase = 0, paso = 0 where codigo = 'camara-1012';
   delete from public.web_leads where page = 'autodiagnostico/camara-1012';
   ```

## Durante la jornada

- **Siguiente** avanza fase a fase. En las fases de problema (OP 40 a OP 80) avanza primero los 4 pasos del método y después pasa al siguiente problema. También puedes tocar cualquier fase o paso directamente.
- Los móviles que han terminado muestran, en cada problema, la respuesta del asistente y su acción para mañana.
- El progreso de cada asistente se guarda en su móvil: si recarga la página, sigue donde estaba.

Al terminar, cierra la sesión para que no entren más respuestas:
```sql
update diagnostico.sesiones set abierta = false where codigo = 'camara-1012';
```

## Leads

Cada email crea una fila en `public.web_leads`:

- `name`, `company`, `email`
- `page = 'autodiagnostico/camara-1012'`, `utm_source = 'camara-alava'`, `utm_medium = 'evento'`, `utm_campaign = 'camara-1012'`
- `interest_level`: `valorando` si acepta que le contactéis, si no `curiosidad`
- `message`: índice, nivel de cada problema, por dónde empezar, perfil y consentimientos

La app **no envía emails**. "Te lo enviamos esta noche" lo hacéis vosotros a partir de `web_leads`.

## Cálculos

Están en `lib/datos.ts`: preguntas, puntuación, niveles, acciones, titulares y cifras clave. Criterios elegidos donde el documento no los fijaba:

- **Empresas que ya usan IA (esta sala):** pregunta 4 = "En algún proceso concreto" o "Tenemos un proyecto en marcha".
- **"Tiene a alguien clave que se jubila":** pregunta 6 ≠ "Ninguna".
- **"Teclea un pedido tres veces o más":** pregunta 7 = "Tres" o "Cuatro o más".
- **"Nadie decide":** pregunta 13 = "Cada uno se lo apaña" o "Nadie, gana quien más insiste".
- **Foco de cada problema:** muestra la primera pregunta del problema. La cifra clave de OP 30 y OP 40 es el % que responde "Días" o peor.

## Desarrollo

```bash
npm install
cp .env.example .env.local   # y rellénalo
npm run dev
```
