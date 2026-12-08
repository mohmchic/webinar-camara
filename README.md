# Autodiagnóstico en directo · Cámara de Álava

App de la jornada: el **móvil** de cada asistente, el **mando** del presentador y el **proyector**, conectados a la misma sesión (`camara-1012`).

| Ruta | Quién la abre |
| --- | --- |
| `/` | Asistentes (es la dirección del QR) |
| `/proyector` | El ordenador del proyector, a pantalla completa (F11) |
| `/mando` | Beñat y Moha, con la clave del presentador |

Next.js 16 en Vercel, con un **proyecto de Supabase propio**, separado del ERP. Los leads se guardan en `diagnostico.leads` de ese proyecto. Opcionalmente, se copian también en `public.web_leads` del ERP.

## Seguridad

- **Sin claves de Supabase en la app.** No se usa ni la `anon` ni la `service_role`. La app se conecta con un rol propio, `diagnostico_app`, que solo puede:
  - leer y escribir en el esquema `diagnostico` (sesiones y respuestas),
  - **insertar** en `diagnostico.leads`, siempre con `status = 'nuevo'`. No puede leer, editar ni borrar leads.
- La base de datos es un proyecto aparte: la app no tiene ninguna conexión con el ERP. La única excepción es la copia opcional de leads, que usa otro rol (`diagnostico_leads`) que **solo puede insertar** en `public.web_leads`.
- El esquema `diagnostico` no está expuesto en la API REST de Supabase, y `anon`/`authenticated` no tienen permisos sobre él.
- Todo el acceso a la base de datos pasa por las rutas de servidor (`app/api/*`). El navegador nunca se conecta a Supabase.
- El proyector y los móviles solo reciben **datos agregados**, y nada hasta que hay al menos 5 respuestas terminadas.
- El resultado que va al lead se recalcula en el servidor (no se confía en lo que manda el móvil). Solo se admite un lead por participante.
- El mando se protege con una clave (`PRESENTER_KEY`) que se canjea por una cookie firmada `httpOnly` + `SameSite=Strict` de 14 h.
- Validación estricta de entradas (zod + restricciones en la base de datos), honeypot antibots, comprobación de origen en los POST, límite de 600 participantes por sesión y cabeceras de seguridad (CSP, HSTS, `X-Frame-Options`, `noindex`).

## Puesta en marcha (15 minutos)

### 1. Supabase: proyecto nuevo

1. Crea un proyecto nuevo (por ejemplo `autodiagnostico`) en la región **Central EU (Frankfurt)**, la misma que las funciones de Vercel.
2. En su **SQL Editor**, ejecuta, por orden, los ficheros de `supabase/migrations/`. El primero (`20261207000000_diagnostico.sql`) crea el esquema `diagnostico` (sesiones, respuestas y leads), el rol `diagnostico_app` sin contraseña, sus permisos y la sesión `camara-1012`. El segundo (`20261208000000_fases_guion_final.sql`) adapta las fases al guion final. **Si ya ejecutaste el primero, ejecuta solo el segundo.**
3. Genera una contraseña en tu ordenador (solo letras y números, para no tener que codificarla en la URL):
   ```bash
   openssl rand -hex 24
   ```
4. Asígnala en el SQL Editor (no queda en el historial de migraciones):
   ```sql
   alter role diagnostico_app password 'LA_CONTRASEÑA';
   ```
5. Copia la cadena de conexión: botón **Connect** → **Transaction pooler** (puerto 6543). Cambia el usuario `postgres.REF` por `diagnostico_app.REF` (REF es el identificador del proyecto) y pon la contraseña:
   ```
   postgresql://diagnostico_app.REF:LA_CONTRASEÑA@aws-0-eu-central-1.pooler.supabase.com:6543/postgres
   ```
   Usa el host que te dé el panel: puede ser `aws-0-…` o `aws-1-…`.

**Opcional: que los leads lleguen también al ERP.** En el SQL Editor del proyecto *erp*, ejecuta `supabase/erp-opcional/leads_al_erp.sql` y ponle contraseña con `alter role diagnostico_leads password '...'`. Después pon su cadena de conexión (usuario `diagnostico_leads.keejimxmqgjthqvzcxhz`) en `LEADS_DATABASE_URL`. Si no lo haces, el ERP no se toca.

### 2. Vercel

1. **Add New → Project** → importa `mohmchic/webinar-camara`. No hay que tocar nada del build.
2. En **Environment Variables**:

   | Variable | Valor |
   | --- | --- |
   | `DATABASE_URL` | la cadena del paso 1.5 |
   | `LEADS_DATABASE_URL` | opcional: copia de leads en el ERP |
   | `PRESENTER_KEY` | una clave larga para el mando (mínimo 12 caracteres) |
   | `SESSION_CODE` | `camara-1012` |
   | `NEXT_PUBLIC_SITE_URL` | `https://diagnostico.procesim.com` (lo que codifica el QR) |
   | `NEXT_PUBLIC_PRIVACY_URL` | la URL de la política de privacidad de Procesim. **Ábrela y comprueba que existe**: si falta, el enlace lleva a la portada |
   | `NEXT_PUBLIC_KIT_URL` | el enlace al kit. El móvil lo enseña en el cierre y el proyector pone su QR |

   Opcionales: `MOBILE_HEADER` (por defecto "Cámara de Álava · 10.12") y `PROJECTOR_HEADER` (por defecto "Cámara de Álava · 10 de diciembre").
3. **Deploy**. Las funciones corren en Frankfurt (`fra1`, en `vercel.json`), junto a la base de datos.
4. En **Settings → Domains**, añade `diagnostico.procesim.com` y crea en el DNS el CNAME que indique Vercel.

### 3. Prueba antes de la jornada

1. Abre `/proyector` en un ordenador y `/mando` en el móvil.
2. Haz el diagnóstico desde 5 móviles (o pestañas de incógnito): los contadores suben y, a partir de 5, salen los datos.
3. Mueve las fases desde el mando y comprueba que el proyector cambia.
4. Envía un email de prueba y comprueba que aparece en `diagnostico.leads` (y en `web_leads` del ERP, si activaste la copia).
5. Borra las pruebas. **Hazlo sí o sí si hiciste pruebas antes del cambio de orden de las preguntas**: esas respuestas están en el orden antiguo y falsearían los datos de la sala.
   ```sql
   delete from diagnostico.respuestas where sesion = 'camara-1012';
   update diagnostico.sesiones set fase = 0, paso = 0 where codigo = 'camara-1012';
   delete from diagnostico.leads where page = 'autodiagnostico/camara-1012';
   ```

## Durante la jornada

- Fases, en el orden del guion: Entrada, Diagnóstico, Resultados, los 5 problemas (Dependencia, Visibilidad, Duplicidad, Rastro y Gobierno), Agentes, Hoja de ruta, Debate y Cierre. Los minutos del mando son orientativos: ajústalos en `FASES` de `lib/datos.ts`.
- **Siguiente** avanza fase a fase. En cada problema hay dos pasos: **Sin tecnología · Beñat** y **Con IA · Moha**. También puedes tocar cualquier fase o paso directamente.
- El proyector enseña cifras absolutas ("11 de 20"), nunca porcentajes, y nada hasta que hay 5 respuestas terminadas. No hay desglose por sector ni por tamaño a propósito: con pocas personas por sector se reconocerían.

### Cómo convive con las diapositivas

En el portátil, Slides y `/proyector` en dos ventanas; se cambia con Alt+Tab. `/proyector` se usa en tres momentos:

1. **Diagnóstico**: QR y contador.
2. **Resultados de la sala**.
3. **Primer paso de cada problema**: la pregunta de la sala y su cifra clave. Después se vuelve a Slides.

En Agentes, Hoja de ruta y Debate el proyector deja los resultados de la sala de fondo, por si hace falta volver a ellos. En Cierre enseña el QR del kit. La diapositiva de resultados con huecos queda solo de respaldo por si falla la app.
- Los móviles que han terminado muestran, en cada problema, la respuesta del asistente y su acción para mañana.
- El progreso de cada asistente se guarda en su móvil: si recarga la página, sigue donde estaba.

Al terminar, cierra la sesión para que no entren más respuestas:
```sql
update diagnostico.sesiones set abierta = false where codigo = 'camara-1012';
```

## Leads

Cada email crea una fila en `diagnostico.leads`, con las mismas columnas que `web_leads` del ERP (y una copia en el ERP si está activada):

- `name`, `company`, `email`
- `page = 'autodiagnostico/camara-1012'`, `utm_source = 'camara-alava'`, `utm_medium = 'evento'`, `utm_campaign = 'camara-1012'`
- `interest_level`: `valorando` si acepta que le contactéis, si no `curiosidad`
- `message`: índice, nivel de cada problema, por dónde empezar, perfil y consentimientos

El primer bloque de `message` (hasta la primera línea en blanco) es el resultado de la persona, listo para su email. Lo que va detrás (perfil y consentimientos) es para uso interno.

Para verlos, en el SQL Editor del proyecto: `select * from diagnostico.leads order by created_at desc;`. También puedes exportarlos a CSV desde ahí.

La app **no envía emails**. "Te lo enviamos esta noche" lo hacéis vosotros a partir de esos leads.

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


## Email del jueves por la noche

La app **no envía emails**. El sistema es: exportar los leads a una hoja y hacer una combinación de correspondencia desde Gmail.

1. En el SQL Editor del proyecto, ejecuta y descarga el resultado como CSV:
   ```sql
   select name as nombre,
          company as empresa,
          email,
          case when interest_level = 'valorando' then 'sí' else 'no' end as contacto,
          split_part(message, E'\n\n', 1) as resultado
     from diagnostico.leads
    where page = 'autodiagnostico/camara-1012'
    order by created_at;
   ```
2. Importa el CSV en una hoja de Google Sheets.
3. En Gmail, redacta el correo con la combinación de correspondencia y usa los campos `{{nombre}}`, `{{empresa}}` y `{{resultado}}`, más el enlace al kit.
4. **Consentimiento**: haz dos envíos filtrando la columna `contacto`.
   - `contacto = no`: solo el informe (`{{resultado}}`) y el kit. Nada comercial: ni ofertas, ni propuesta de reunión.
   - `contacto = sí`: lo mismo y, además, la propuesta de revisar los resultados con Procesim.
5. Envía antes una prueba a vosotros mismos.
