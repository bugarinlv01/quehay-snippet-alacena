-- Ejecutar en Supabase → SQL Editor → New query → Run

create table if not exists public.sesiones (
  id uuid primary key,
  participante text not null,
  version text not null,
  inicio timestamptz not null default now(),
  fin timestamptz,
  completada boolean not null default false,
  -- Tarea 1: registrar 10 productos del ticket
  t1_segundos numeric,
  t1_campos_correctos int,
  t1_campos_total int,
  t1_precision numeric,          -- 0 a 1
  t1_productos_correctos int,    -- productos con los 4 campos bien
  t1_correcciones int,           -- borrados y ajustes +/-
  t1_extras int,                 -- productos que no venían en el ticket
  -- Tarea 2: actualizar inventario
  t2_segundos numeric,
  t2_aciertos int,
  t2_total int,
  t2_clics int,
  t2_clics_minimos int,
  t2_cambios_no_pedidos int,
  -- Tarea 3: segundo ticket (15 productos), mide aprendizaje
  t3_segundos numeric,
  t3_campos_correctos int,
  t3_campos_total int,
  t3_precision numeric,
  t3_productos_correctos int,
  t3_correcciones int,
  t3_extras int,
  mejora_tiempo_por_producto numeric, -- (seg/producto T1 - seg/producto T3) / seg/producto T1
  cumple_hipotesis boolean,
  detalle jsonb
);

create table if not exists public.eventos (
  id bigint generated always as identity primary key,
  sesion_id uuid not null references public.sesiones(id) on delete cascade,
  tipo text not null,
  datos jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now()
);

create index if not exists eventos_sesion_idx on public.eventos (sesion_id);
create index if not exists sesiones_version_idx on public.sesiones (version);

alter table public.sesiones enable row level security;
alter table public.eventos enable row level security;

-- El snippet es público (sin login): puede crear, actualizar y leer resultados del experimento.
-- No se guarda información personal; solo un código de participante.
create policy "snippet inserta sesiones" on public.sesiones for insert to anon with check (true);
create policy "snippet actualiza sesiones" on public.sesiones for update to anon using (true) with check (true);
create policy "snippet lee sesiones" on public.sesiones for select to anon using (true);
create policy "snippet inserta eventos" on public.eventos for insert to anon with check (true);
create policy "snippet lee eventos" on public.eventos for select to anon using (true);

grant select, insert, update on public.sesiones to anon;
grant select, insert on public.eventos to anon;
