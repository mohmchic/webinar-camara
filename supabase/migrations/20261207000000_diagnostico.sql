-- Autodiagnóstico en directo (Cámara de Álava)
-- Para un proyecto de Supabase PROPIO, separado del ERP.
--
-- Seguridad:
--  * Las tablas viven en el esquema `diagnostico`, que NO está expuesto por la API REST
--    de Supabase, y no tienen permisos para anon/authenticated.
--  * La app se conecta con un rol propio, `diagnostico_app`, de mínimo privilegio:
--      - lee y escribe solo en diagnostico.sesiones / diagnostico.respuestas
--      - en diagnostico.leads solo puede INSERTAR (no puede leer, editar ni borrar leads)
--  * El rol se crea SIN contraseña: hay que ponérsela a mano (ver README) para que
--    la contraseña no quede en el historial de migraciones.

create schema if not exists diagnostico;
revoke all on schema diagnostico from public, anon, authenticated;

create table if not exists diagnostico.sesiones (
  codigo      text primary key check (codigo ~ '^[a-z0-9-]{3,40}$'),
  fase        smallint not null default 0 check (fase between 0 and 9),
  paso        smallint not null default 0 check (paso between 0 and 3),
  abierta     boolean  not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists diagnostico.respuestas (
  id            uuid primary key default gen_random_uuid(),
  sesion        text not null references diagnostico.sesiones(codigo) on delete cascade,
  participante  uuid not null,
  respuestas    smallint[] not null default '{}'
                check (cardinality(respuestas) <= 14 and 0 <= all(respuestas) and 4 >= all(respuestas)),
  terminado     boolean not null default false,
  email_enviado boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (sesion, participante)
);

-- Leads del formulario. Mismas columnas que public.web_leads del ERP,
-- para poder exportarlos o sincronizarlos tal cual.
create table if not exists diagnostico.leads (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  name              text not null check (char_length(name) between 1 and 120),
  email             text not null check (char_length(email) between 3 and 160),
  phone             text check (char_length(phone) <= 40),
  company           text check (char_length(company) <= 160),
  message           text check (char_length(message) <= 2000),
  page              text check (char_length(page) <= 300),
  status            text not null default 'nuevo',
  interest_level    text check (interest_level in ('curiosidad', 'valorando', 'urgente')),
  referrer          text,
  utm_source        text,
  utm_medium        text,
  utm_campaign      text,
  landing_page      text,
  admin_notified_at timestamptz
);

create index if not exists respuestas_sesion_idx on diagnostico.respuestas (sesion);

alter table diagnostico.sesiones   enable row level security;
alter table diagnostico.respuestas enable row level security;
alter table diagnostico.leads      enable row level security;
revoke all on all tables in schema diagnostico from public, anon, authenticated;

-- Rol de la app (sin contraseña: se asigna a mano)
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'diagnostico_app') then
    create role diagnostico_app login noinherit nosuperuser nocreatedb nocreaterole
      nobypassrls noreplication connection limit 40;
  end if;
end $$;

grant usage on schema diagnostico to diagnostico_app;
grant select, update on diagnostico.sesiones to diagnostico_app;
grant select, insert, update on diagnostico.respuestas to diagnostico_app;

drop policy if exists app_sesiones on diagnostico.sesiones;
create policy app_sesiones on diagnostico.sesiones
  for all to diagnostico_app using (true) with check (true);

drop policy if exists app_respuestas on diagnostico.respuestas;
create policy app_respuestas on diagnostico.respuestas
  for all to diagnostico_app using (true) with check (true);

-- leads: solo INSERT de columnas concretas, siempre con status 'nuevo'
grant insert (name, email, company, message, page, status, interest_level,
              referrer, utm_source, utm_medium, utm_campaign, landing_page)
  on diagnostico.leads to diagnostico_app;

drop policy if exists app_inserta_leads on diagnostico.leads;
create policy app_inserta_leads on diagnostico.leads
  for insert to diagnostico_app with check (status = 'nuevo');

-- Sesión de la jornada
insert into diagnostico.sesiones (codigo) values ('camara-1012')
  on conflict (codigo) do nothing;
