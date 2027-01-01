-- APLICADA el 01/01/2027 (DP4, oferta dormida). Planes 2027, paso 2 de 2: oferta VERSIONADA de límites, sin tocar los derechos de nadie.
--
-- Idea: cada cuenta tiene una versión de oferta (`User.planVersion`). Todas empiezan en 'legado' y siguen EXACTAMENTE con los límites de
-- hoy (`PlanLimite` y `PlanCapacidad`). La oferta 2027 vive en tablas nuevas (`PlanOferta`, `PlanOfertaCapacidad`) con la versión
-- '2027-01'. Una cuenta solo pasa a '2027-01' cuando se active la oferta y con su transición acordada: esta migración no cambia ninguna.
--
-- Cambios de comportamiento solo para la versión '2027-01':
--  · tipo nuevo PAGINA: cada página NUEVA de resultados gasta 1 (lo que sale de la memoria no llama a esta función, así que no gasta);
--  · ventana MES también en Gratis (Gratis permanente que se renueva cada mes, no una prueba TOTAL);
--  · capacidad con productos activos y vigilados (Gratis: 5 activos y 0 vigilados = solo comprobación al publicar y al vender);
--  · TRIAL se lee como GRATIS; ENTERPRISE (a medida) conserva sus números de hoy y nunca pasa solo a PREMIUM.
-- Los topes por día son una propuesta de este archivo (para repartir el mes y frenar abusos), no salen del documento de precios.

-- 1) Versión de la oferta en cada cuenta (todas 'legado')
alter table public."User" add column if not exists "planVersion" text not null default 'legado'
  constraint "User_planVersion_check" check ("planVersion" in ('legado', '2027-01'));
-- `User` tiene permisos por columna: la columna nueva necesita el suyo para que la app la pueda leer (regla del CLAUDE.md)
grant select ("planVersion") on public."User" to authenticated;

-- 1 bis) El contador admite el tipo nuevo PAGINA (en la base real UsoCuota solo admite FICHA, COTIZACION_ENVIO, BUSQUEDA e IMPORTACION)
alter table public."UsoCuota" drop constraint if exists "UsoCuota_tipo_check";
alter table public."UsoCuota" add constraint "UsoCuota_tipo_check" check (tipo in ('FICHA', 'COTIZACION_ENVIO', 'BUSQUEDA', 'IMPORTACION', 'PAGINA'));

-- 2) Límites versionados
create table if not exists public."PlanOferta" (
  version         text not null,
  plan            "PlanTier" not null,
  tipo            text not null check (tipo in ('PAGINA', 'BUSQUEDA', 'IMPORTACION', 'FICHA', 'COTIZACION_ENVIO')),
  ventana         text not null check (ventana in ('MES', 'TOTAL')),
  "limiteVentana" integer not null check ("limiteVentana" >= 0),
  "limiteDia"     integer not null check ("limiteDia" >= 0),
  primary key (version, plan, tipo)
);
create table if not exists public."PlanOfertaCapacidad" (
  version              text not null,
  plan                 "PlanTier" not null,
  "productosPorTanda"  integer not null check ("productosPorTanda" >= 1),
  "paginasPorBusqueda" integer not null check ("paginasPorBusqueda" >= 1),
  activos              integer check (activos is null or activos >= 0),
  vigilados            integer check (vigilados is null or vigilados >= 0),
  primary key (version, plan),
  check (vigilados is null or activos is null or vigilados <= activos)
);
alter table public."PlanOferta" enable row level security;
alter table public."PlanOfertaCapacidad" enable row level security;
-- En esta base las tablas nuevas nacen con TODOS los permisos para anon y authenticated (también TRUNCATE, que no mira las políticas):
-- primero se quitan y luego se da solo lectura a quien tiene sesión. Nadie escribe desde la app.
revoke all on public."PlanOferta", public."PlanOfertaCapacidad" from anon, authenticated;
drop policy if exists "oferta_lectura" on public."PlanOferta";
create policy "oferta_lectura" on public."PlanOferta" for select to authenticated using (true);
drop policy if exists "oferta_cap_lectura" on public."PlanOfertaCapacidad";
create policy "oferta_cap_lectura" on public."PlanOfertaCapacidad" for select to authenticated using (true);
grant select on public."PlanOferta", public."PlanOfertaCapacidad" to authenticated;

insert into public."PlanOferta" (version, plan, tipo, ventana, "limiteVentana", "limiteDia") values
  ('2027-01', 'GRATIS',  'PAGINA',           'MES',  15,   5),
  ('2027-01', 'GRATIS',  'IMPORTACION',      'MES',   5,   3),
  ('2027-01', 'GRATIS',  'FICHA',            'MES',   3,   2),
  ('2027-01', 'GRATIS',  'COTIZACION_ENVIO', 'MES',  10,   5),
  ('2027-01', 'STARTER', 'PAGINA',           'MES', 100,  15),
  ('2027-01', 'STARTER', 'IMPORTACION',      'MES',  30,  10),
  ('2027-01', 'STARTER', 'FICHA',            'MES',  20,   5),
  ('2027-01', 'STARTER', 'COTIZACION_ENVIO', 'MES',  60,  15),
  ('2027-01', 'PRO',     'PAGINA',           'MES', 250,  30),
  ('2027-01', 'PRO',     'IMPORTACION',      'MES', 100,  20),
  ('2027-01', 'PRO',     'FICHA',            'MES',  60,  10),
  ('2027-01', 'PRO',     'COTIZACION_ENVIO', 'MES', 180,  30),
  ('2027-01', 'PREMIUM', 'PAGINA',           'MES', 500,  50),
  ('2027-01', 'PREMIUM', 'IMPORTACION',      'MES', 250,  40),
  ('2027-01', 'PREMIUM', 'FICHA',            'MES', 150,  25),
  ('2027-01', 'PREMIUM', 'COTIZACION_ENVIO', 'MES', 500,  60),
  -- A medida: los mismos números que hoy (PlanLimite ENTERPRISE); la búsqueda pasa a contarse por página con el mismo total
  ('2027-01', 'ENTERPRISE', 'PAGINA',           'MES', 3000, 200),
  ('2027-01', 'ENTERPRISE', 'IMPORTACION',      'MES', 2000, 150),
  ('2027-01', 'ENTERPRISE', 'FICHA',            'MES',  250,  40),
  ('2027-01', 'ENTERPRISE', 'COTIZACION_ENVIO', 'MES', 1000, 150)
on conflict (version, plan, tipo) do update set ventana = excluded.ventana, "limiteVentana" = excluded."limiteVentana", "limiteDia" = excluded."limiteDia";

insert into public."PlanOfertaCapacidad" (version, plan, "productosPorTanda", "paginasPorBusqueda", activos, vigilados) values
  ('2027-01', 'GRATIS',      1, 1,   5,   0),
  ('2027-01', 'STARTER',     5, 2,  25,  25),
  ('2027-01', 'PRO',        10, 3,  75,  75),
  ('2027-01', 'PREMIUM',    20, 4, 100, 100),
  ('2027-01', 'ENTERPRISE', 20, 15, null, null)
on conflict (version, plan) do update set "productosPorTanda" = excluded."productosPorTanda", "paginasPorBusqueda" = excluded."paginasPorBusqueda", activos = excluded.activos, vigilados = excluded.vigilados;

-- 2 bis) LLAVE de la oferta en DropshipPilot, APAGADA. Aunque Retador anuncie una versión nueva, aquí no se aplica a nadie mientras esté
-- apagada: hacen falta las dos partes. «prueba» = solo las cuentas de la lista; «activa» = todas. Cambiarla necesita permiso de Daniel.
create table if not exists public."PlanOfertaActivacion" (
  version          text primary key,
  estado           text not null default 'apagada' check (estado in ('apagada', 'prueba', 'activa')),
  "cuentasPrueba"  text[] not null default '{}',
  "actualizadoEn"  timestamptz not null default now()
);
alter table public."PlanOfertaActivacion" enable row level security;
revoke all on public."PlanOfertaActivacion" from anon, authenticated;
insert into public."PlanOfertaActivacion" (version, estado) values ('2027-01', 'apagada') on conflict (version) do nothing;

create or replace function public.oferta_abierta(p_user text, p_version text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select a.estado = 'activa' or (a.estado = 'prueba' and p_user = any (a."cuentasPrueba"))
                     from public."PlanOfertaActivacion" a where a.version = p_version), false);
$$;
revoke all on function public.oferta_abierta(text, text) from public, anon, authenticated;
grant execute on function public.oferta_abierta(text, text) to service_role;

-- 3) Plan efectivo de una cuenta en su versión (TRIAL se lee como GRATIS en la oferta nueva)
create or replace function public.plan_efectivo(p_user text)
returns table (version text, plan "PlanTier")
language sql stable security definer set search_path = public as $$
  select u."planVersion",
         case when u."planVersion" <> 'legado' and u.plan = 'TRIAL' then 'GRATIS'::"PlanTier" else u.plan end
    from public."User" u where u.id = p_user;
$$;

-- 4) consumir_cuota: MISMA firma y MISMAS respuestas que hoy; solo cambia de dónde lee el límite según la versión de la cuenta
create or replace function public.consumir_cuota(p_user text, p_tipo text, p_cantidad integer default 1)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_version text;
  v_plan "PlanTier";
  v_ventana text; v_lim_v integer; v_lim_d integer;
  v_ahora timestamp := (now() at time zone 'utc');
  v_clave_v text; v_clave_d text; v_usado_v integer; v_usado_d integer;
begin
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 50 then
    return jsonb_build_object('permitido', false, 'motivo', 'cantidad');
  end if;
  select e.version, e.plan into v_version, v_plan from public.plan_efectivo(p_user) e;
  if v_plan is null then return jsonb_build_object('permitido', false, 'motivo', 'usuario'); end if;
  if exists (select 1 from public."UsuarioSinLimite" where "userId" = p_user) then
    return jsonb_build_object('permitido', true, 'plan', v_plan, 'version', v_version, 'sinLimite', true);
  end if;
  if v_version = 'legado' then
    select ventana, "limiteVentana", "limiteDia" into v_ventana, v_lim_v, v_lim_d from public."PlanLimite" where plan = v_plan and tipo = p_tipo;
  else
    select ventana, "limiteVentana", "limiteDia" into v_ventana, v_lim_v, v_lim_d from public."PlanOferta" where version = v_version and plan = v_plan and tipo = p_tipo;
  end if;
  if v_ventana is null then return jsonb_build_object('permitido', false, 'motivo', 'sin_limite', 'plan', v_plan, 'version', v_version); end if;
  v_clave_v := case v_ventana when 'TOTAL' then 'T' else 'M:' || to_char(v_ahora, 'YYYY-MM') end;
  v_clave_d := 'D:' || to_char(v_ahora, 'YYYY-MM-DD');
  -- Un solo consumo a la vez por cuenta y tipo (a prueba de pulsaciones repetidas y pestañas abiertas)
  perform pg_advisory_xact_lock(hashtextextended(p_user || ':' || p_tipo, 0));
  select coalesce(max(usado), 0) into v_usado_v from public."UsoCuota" where "userId" = p_user and tipo = p_tipo and clave = v_clave_v;
  select coalesce(max(usado), 0) into v_usado_d from public."UsoCuota" where "userId" = p_user and tipo = p_tipo and clave = v_clave_d;
  if v_usado_d + p_cantidad > v_lim_d then
    return jsonb_build_object('permitido', false, 'motivo', 'dia', 'plan', v_plan, 'version', v_version, 'usadoDia', v_usado_d, 'limiteDia', v_lim_d, 'usadoVentana', v_usado_v, 'limiteVentana', v_lim_v, 'ventana', v_ventana);
  end if;
  if v_usado_v + p_cantidad > v_lim_v then
    return jsonb_build_object('permitido', false, 'motivo', 'ventana', 'plan', v_plan, 'version', v_version, 'usadoDia', v_usado_d, 'limiteDia', v_lim_d, 'usadoVentana', v_usado_v, 'limiteVentana', v_lim_v, 'ventana', v_ventana);
  end if;
  insert into public."UsoCuota" ("userId", tipo, clave, usado) values (p_user, p_tipo, v_clave_v, p_cantidad)
    on conflict ("userId", tipo, clave) do update set usado = public."UsoCuota".usado + p_cantidad, "actualizadoEn" = now();
  insert into public."UsoCuota" ("userId", tipo, clave, usado) values (p_user, p_tipo, v_clave_d, p_cantidad)
    on conflict ("userId", tipo, clave) do update set usado = public."UsoCuota".usado + p_cantidad, "actualizadoEn" = now();
  return jsonb_build_object('permitido', true, 'plan', v_plan, 'version', v_version, 'usadoDia', v_usado_d + p_cantidad, 'limiteDia', v_lim_d, 'usadoVentana', v_usado_v + p_cantidad, 'limiteVentana', v_lim_v, 'ventana', v_ventana);
end;
$$;

-- 5) Una página de búsqueda NUEVA (lo que sale de la memoria no llama aquí):
--    · legado: como hoy, solo la página 1 gasta 1 BUSQUEDA; las demás no gastan (hasta las páginas del plan);
--    · 2027-01: cada página gasta 1 PAGINA, y no se puede pasar de las páginas por búsqueda del plan.
create or replace function public.consumir_pagina(p_user text, p_pagina integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_version text; v_plan "PlanTier"; v_max integer;
begin
  if p_pagina is null or p_pagina < 1 then return jsonb_build_object('permitido', false, 'motivo', 'pagina'); end if;
  select e.version, e.plan into v_version, v_plan from public.plan_efectivo(p_user) e;
  if v_plan is null then return jsonb_build_object('permitido', false, 'motivo', 'usuario'); end if;
  if v_version = 'legado' then
    select "paginasPorBusqueda" into v_max from public."PlanCapacidad" where plan = v_plan;
  else
    select "paginasPorBusqueda" into v_max from public."PlanOfertaCapacidad" where version = v_version and plan = v_plan;
  end if;
  if v_max is not null and p_pagina > v_max
     and not exists (select 1 from public."UsuarioSinLimite" where "userId" = p_user) then
    return jsonb_build_object('permitido', false, 'motivo', 'paginas', 'plan', v_plan, 'version', v_version, 'paginasPorBusqueda', v_max);
  end if;
  if v_version = 'legado' then
    if p_pagina = 1 then return public.consumir_cuota(p_user, 'BUSQUEDA', 1) || jsonb_build_object('tipo', 'BUSQUEDA'); end if;
    return jsonb_build_object('permitido', true, 'plan', v_plan, 'version', v_version, 'sinGasto', true);
  end if;
  return public.consumir_cuota(p_user, 'PAGINA', 1) || jsonb_build_object('tipo', 'PAGINA');
end;
$$;

-- 6) Capacidad de la cuenta (para la pantalla, el asistente, publicar y la vigilancia). Activos/vigilados null = sin tope propio (legado).
create or replace function public.capacidad_de_usuario(p_user text)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when e.version = 'legado' then
    (select jsonb_build_object('version', e.version, 'plan', e.plan, 'productosPorTanda', c."productosPorTanda", 'paginasPorBusqueda', c."paginasPorBusqueda", 'activos', null, 'vigilados', null)
       from public."PlanCapacidad" c where c.plan = e.plan)
  else
    (select jsonb_build_object('version', e.version, 'plan', e.plan, 'productosPorTanda', c."productosPorTanda", 'paginasPorBusqueda', c."paginasPorBusqueda", 'activos', c.activos, 'vigilados', c.vigilados)
       from public."PlanOfertaCapacidad" c where c.version = e.version and c.plan = e.plan)
  end
  from public.plan_efectivo(p_user) e;
$$;

revoke all on function public.plan_efectivo(text) from public, anon, authenticated;
revoke all on function public.consumir_cuota(text, text, integer) from public, anon, authenticated;
revoke all on function public.consumir_pagina(text, integer) from public, anon, authenticated;
revoke all on function public.capacidad_de_usuario(text) from public, anon, authenticated;
grant execute on function public.plan_efectivo(text), public.consumir_cuota(text, text, integer), public.consumir_pagina(text, integer), public.capacidad_de_usuario(text) to service_role;
