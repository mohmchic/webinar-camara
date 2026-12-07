-- OPCIONAL. Solo si además quieres que cada lead llegue a public.web_leads del ERP.
-- Se ejecuta en el proyecto *erp*, no en el del autodiagnóstico.
--
-- Crea un rol que SOLO puede insertar en public.web_leads (con status 'nuevo').
-- No puede leer ni modificar nada del ERP. Se crea sin contraseña: asígnala a mano
--   alter role diagnostico_leads password '...';
-- y pon su cadena de conexión en la variable LEADS_DATABASE_URL de Vercel.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'diagnostico_leads') then
    create role diagnostico_leads login noinherit nosuperuser nocreatedb nocreaterole
      nobypassrls noreplication connection limit 10;
  end if;
end $$;

grant usage on schema public to diagnostico_leads;
grant insert (name, email, company, message, page, status, interest_level,
              referrer, utm_source, utm_medium, utm_campaign, landing_page)
  on public.web_leads to diagnostico_leads;

drop policy if exists "autodiagnostico inserta leads" on public.web_leads;
create policy "autodiagnostico inserta leads" on public.web_leads
  for insert to diagnostico_leads with check (status = 'nuevo');
