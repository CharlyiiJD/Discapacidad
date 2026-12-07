-- UNCP Accesible · Módulos del Capítulo VII
-- Ejecutar una sola vez en Supabase (SQL Editor). Es idempotente: puede volver a ejecutarse.
-- Crea: comunicados, reportes_barreras, ajustes_razonables, ajustes_notificaciones.
-- Protección de datos (Ley 29733): RLS en todas las tablas; los datos de discapacidad
-- solo los ve su titular, los docentes notificados (sin el detalle libre) y el rol master.

create extension if not exists pgcrypto;

-- Rol del usuario actual, sin exponer roles_usuario a otros usuarios.
create or replace function public.uncp_tiene_rol(rol_buscado text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.roles_usuario
    where usuario_id = auth.uid() and rol = rol_buscado
  );
$$;
revoke all on function public.uncp_tiene_rol(text) from public;
grant execute on function public.uncp_tiene_rol(text) to authenticated;

-- ───────────────────────── Comunicados accesibles (RF-01, RF-02, RF-03)
create table if not exists public.comunicados (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 5 and 200),
  fecha date not null default current_date,
  oficina text not null check (char_length(oficina) between 3 and 120),
  cuerpo text not null check (char_length(cuerpo) between 20 and 20000),
  tipo text not null default 'general' check (tipo in ('general', 'phishing')),
  estado text not null default 'borrador' check (estado in ('borrador', 'publicado')),
  origen text not null default 'texto' check (origen in ('texto', 'ocr')),
  creado_por uuid references auth.users (id) default auth.uid(),
  aprobado_por uuid references auth.users (id),
  aprobado_en timestamptz,
  created_at timestamptz not null default now(),
  -- Un borrador generado por OCR solo se publica con aprobación humana registrada.
  constraint comunicado_publicado_aprobado check (estado = 'borrador' or (aprobado_por is not null and aprobado_en is not null))
);
alter table public.comunicados enable row level security;

drop policy if exists "comunicados publicados visibles" on public.comunicados;
create policy "comunicados publicados visibles" on public.comunicados
  for select to anon, authenticated using (estado = 'publicado' or public.uncp_tiene_rol('master'));
drop policy if exists "comunicados gestion master" on public.comunicados;
create policy "comunicados gestion master" on public.comunicados
  for all to authenticated using (public.uncp_tiene_rol('master')) with check (public.uncp_tiene_rol('master'));

-- ───────────────────────── Reporte de barreras (RF-05)
create table if not exists public.reportes_barreras (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) default auth.uid(),
  categoria text not null check (categoria in ('infraestructura', 'senalizacion', 'obras', 'digital', 'servicios', 'via_publica')),
  descripcion text not null check (char_length(descripcion) between 10 and 2000),
  lugar text not null check (char_length(lugar) between 3 and 200),
  latitud double precision check (latitud between -90 and 90),
  longitud double precision check (longitud between -180 and 180),
  precision_m double precision,
  via_publica boolean not null default false,
  oficina_responsable text not null,
  dictado_por_voz boolean not null default false,
  estado text not null default 'recibido' check (estado in ('recibido', 'en_atencion', 'resuelto')),
  created_at timestamptz not null default now()
);
alter table public.reportes_barreras enable row level security;

drop policy if exists "reportes propios" on public.reportes_barreras;
create policy "reportes propios" on public.reportes_barreras
  for select to authenticated using (usuario_id = auth.uid() or public.uncp_tiene_rol('master'));
drop policy if exists "reportes crear" on public.reportes_barreras;
create policy "reportes crear" on public.reportes_barreras
  for insert to authenticated with check (usuario_id = auth.uid() and estado = 'recibido');
drop policy if exists "reportes atender master" on public.reportes_barreras;
create policy "reportes atender master" on public.reportes_barreras
  for update to authenticated using (public.uncp_tiene_rol('master')) with check (public.uncp_tiene_rol('master'));

-- ───────────────────────── Ajustes razonables (RF-06)
create table if not exists public.ajustes_razonables (
  id uuid primary key default gen_random_uuid(),
  estudiante_id uuid not null references auth.users (id) default auth.uid(),
  ajustes text[] not null check (cardinality(ajustes) between 1 and 10),
  detalle text check (detalle is null or char_length(detalle) <= 1000),
  consentimiento boolean not null check (consentimiento),
  consentimiento_en timestamptz not null default now(),
  codigo_constancia text not null unique default ('AR-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  estado text not null default 'vigente' check (estado in ('vigente', 'retirada')),
  retirada_en timestamptz,
  created_at timestamptz not null default now()
);
alter table public.ajustes_razonables enable row level security;

drop policy if exists "ajustes ver propios" on public.ajustes_razonables;
create policy "ajustes ver propios" on public.ajustes_razonables
  for select to authenticated using (estudiante_id = auth.uid() or public.uncp_tiene_rol('master'));
drop policy if exists "ajustes crear" on public.ajustes_razonables;
create policy "ajustes crear" on public.ajustes_razonables
  for insert to authenticated with check (estudiante_id = auth.uid() and estado = 'vigente');
drop policy if exists "ajustes retirar" on public.ajustes_razonables;
create policy "ajustes retirar" on public.ajustes_razonables
  for update to authenticated using (estudiante_id = auth.uid()) with check (estudiante_id = auth.uid());
-- El titular solo puede retirar su solicitud (derecho de cancelación); el resto queda como constancia.
revoke update on public.ajustes_razonables from authenticated;
grant update (estado, retirada_en) on public.ajustes_razonables to authenticated;

create table if not exists public.ajustes_notificaciones (
  id uuid primary key default gen_random_uuid(),
  ajuste_id uuid not null references public.ajustes_razonables (id) on delete cascade,
  curso_id uuid not null,
  curso_nombre text not null,
  docente text not null,
  ajustes text[] not null,
  leida_en timestamptz,
  created_at timestamptz not null default now(),
  unique (ajuste_id, curso_id)
);
alter table public.ajustes_notificaciones enable row level security;

drop policy if exists "notificaciones titular" on public.ajustes_notificaciones;
create policy "notificaciones titular" on public.ajustes_notificaciones
  for select to authenticated using (
    exists (select 1 from public.ajustes_razonables a where a.id = ajuste_id and a.estudiante_id = auth.uid())
    or public.uncp_tiene_rol('docente') or public.uncp_tiene_rol('master')
  );
drop policy if exists "notificaciones crear titular" on public.ajustes_notificaciones;
create policy "notificaciones crear titular" on public.ajustes_notificaciones
  for insert to authenticated with check (
    exists (select 1 from public.ajustes_razonables a where a.id = ajuste_id and a.estudiante_id = auth.uid() and a.estado = 'vigente')
  );
drop policy if exists "notificaciones acuse docente" on public.ajustes_notificaciones;
create policy "notificaciones acuse docente" on public.ajustes_notificaciones
  for update to authenticated using (public.uncp_tiene_rol('docente') or public.uncp_tiene_rol('master'))
  with check (public.uncp_tiene_rol('docente') or public.uncp_tiene_rol('master'));
revoke update on public.ajustes_notificaciones from authenticated;
grant update (leida_en) on public.ajustes_notificaciones to authenticated;

-- Alertas de phishing en tiempo real (RF-03).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'comunicados') then
    alter publication supabase_realtime add table public.comunicados;
  end if;
end $$;
