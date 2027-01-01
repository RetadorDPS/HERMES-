-- AUTORIZADA por Daniel (acto A3, docs/ORDEN_FINAL_PUBLICACION_DP_2027.md). Registro agregado de las llamadas FÍSICAS a los proveedores, por día UTC, proveedor, dirección, acción,
-- origen y resultado. Lo escribe solo el servidor (`_compartido/registro-llamadas.ts`) con una llamada por petición.
-- Sin datos personales, consultas ni claves. Sirve para saber QUÉ gasta la cuota (el pico de AliExpress del 21–25/12/2026 no se pudo
-- explicar porque esto no existía) y para el panel de consumo de Administración.
create table if not exists public."LlamadaProveedorDia" (
  dia        date not null,
  proveedor  text not null check (proveedor in ('CJ_DROPSHIPPING', 'ALIEXPRESS')),
  endpoint   text not null,
  accion     text not null,
  origen     text not null,
  resultado  text not null check (resultado in ('ok', 'error', 'limite')),
  llamadas   integer not null default 0 check (llamadas >= 0),
  -- Puntos de CJ ESTIMADOS con su tabla pública (10 casi todo, 50 la búsqueda). El dato exacto de la cuenta está en "CuentaProveedorEstado"
  puntos     integer check (puntos is null or puntos >= 0),
  ms_total   bigint not null default 0,
  ms_max     integer not null default 0,
  primary key (dia, proveedor, endpoint, accion, origen, resultado)
);
-- Último dato de cuota que devuelve el proveedor sobre la CUENTA (CJ `pointsInfo`: lo usado hoy por la cuenta, compartida con Retador)
create table if not exists public."CuentaProveedorEstado" (
  proveedor    text primary key check (proveedor in ('CJ_DROPSHIPPING', 'ALIEXPRESS')),
  total_dia    integer,
  usados_hoy   integer,
  visto_en     timestamptz not null default now()
);
alter table public."LlamadaProveedorDia" enable row level security;
alter table public."CuentaProveedorEstado" enable row level security;
revoke all on public."LlamadaProveedorDia", public."CuentaProveedorEstado" from anon, authenticated;
-- Solo el administrador lo lee desde la app (panel de consumo)
drop policy if exists "llamadas_solo_admin" on public."LlamadaProveedorDia";
create policy "llamadas_solo_admin" on public."LlamadaProveedorDia" for select to authenticated
  using (private.es_admin());
drop policy if exists "cuenta_solo_admin" on public."CuentaProveedorEstado";
create policy "cuenta_solo_admin" on public."CuentaProveedorEstado" for select to authenticated
  using (private.es_admin());
grant select on public."LlamadaProveedorDia", public."CuentaProveedorEstado" to authenticated;

create or replace function public.registrar_llamadas_proveedor(p_filas jsonb, p_cuenta jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
declare f jsonb;
begin
  for f in select * from jsonb_array_elements(coalesce(p_filas, '[]'::jsonb)) loop
    insert into public."LlamadaProveedorDia" (dia, proveedor, endpoint, accion, origen, resultado, llamadas, puntos, ms_total, ms_max)
    values ((f->>'dia')::date, f->>'proveedor', left(f->>'endpoint', 80), left(f->>'accion', 40), left(f->>'origen', 20), f->>'resultado',
            (f->>'llamadas')::int, nullif(f->>'puntos', '')::int, (f->>'ms_total')::bigint, (f->>'ms_max')::int)
    on conflict (dia, proveedor, endpoint, accion, origen, resultado) do update set
      llamadas = public."LlamadaProveedorDia".llamadas + excluded.llamadas,
      puntos = case when excluded.puntos is null then public."LlamadaProveedorDia".puntos else coalesce(public."LlamadaProveedorDia".puntos, 0) + excluded.puntos end,
      ms_total = public."LlamadaProveedorDia".ms_total + excluded.ms_total,
      ms_max = greatest(public."LlamadaProveedorDia".ms_max, excluded.ms_max);
  end loop;
  if p_cuenta is not null and p_cuenta->>'proveedor' in ('CJ_DROPSHIPPING', 'ALIEXPRESS') then
    insert into public."CuentaProveedorEstado" (proveedor, total_dia, usados_hoy, visto_en)
    values (p_cuenta->>'proveedor', (p_cuenta->>'total')::int, (p_cuenta->>'usadosHoy')::int, coalesce((p_cuenta->>'vistoEn')::timestamptz, now()))
    on conflict (proveedor) do update set total_dia = excluded.total_dia, usados_hoy = excluded.usados_hoy, visto_en = excluded.visto_en
      where public."CuentaProveedorEstado".visto_en <= excluded.visto_en;
  end if;
end;
$$;
revoke all on function public.registrar_llamadas_proveedor(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.registrar_llamadas_proveedor(jsonb, jsonb) to service_role;
