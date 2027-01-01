-- Copia MÍNIMA del esquema REAL de producción (leído el 01/01/2027 con el conector, solo lectura) para probar las propuestas de planes
-- sin tocar la base real. Solo lo que usan las cuotas: tipo de plan, cuentas, límites, capacidad, contador y «sin límite».
do $$ begin create role authenticated; exception when others then null; end $$;
do $$ begin create role anon; exception when others then null; end $$;
do $$ begin create role service_role; exception when others then null; end $$;
-- Igual que en producción: lo nuevo nace con todos los permisos abiertos, así que cada migración tiene que cerrarlos
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create type public."ProductStatus" as enum ('DRAFT', 'ACTIVE', 'PAUSED', 'OUT_OF_STOCK', 'ERROR', 'ARCHIVED');
create type public."PlanTier" as enum ('TRIAL', 'STARTER', 'PRO', 'ENTERPRISE');
create table public."User" (id text primary key, plan "PlanTier" not null default 'TRIAL', "planElegidoEn" timestamp, "planOrigen" text check ("planOrigen" in ('PROPIO', 'RETADOR')));
-- Permisos reales de `User`: columna a columna (la app no puede cambiar su plan)
revoke all on public."User" from anon, authenticated;
grant select (id, plan, "planOrigen", "planElegidoEn") on public."User" to authenticated;
create table public."PlanLimite" (
  plan "PlanTier" not null, tipo text not null check (tipo in ('FICHA', 'COTIZACION_ENVIO', 'BUSQUEDA', 'IMPORTACION')),
  ventana text not null check (ventana in ('MES', 'TOTAL')), "limiteVentana" integer not null check ("limiteVentana" >= 0), "limiteDia" integer not null check ("limiteDia" >= 0),
  primary key (plan, tipo));
create table public."PlanCapacidad" (plan "PlanTier" primary key, "productosPorTanda" integer not null check ("productosPorTanda" between 1 and 50), "paginasPorBusqueda" integer not null check ("paginasPorBusqueda" between 1 and 50));
create table public."UsoCuota" (
  "userId" text not null references public."User"(id) on update cascade on delete cascade,
  tipo text not null constraint "UsoCuota_tipo_check" check (tipo in ('FICHA', 'COTIZACION_ENVIO', 'BUSQUEDA', 'IMPORTACION')),
  clave text not null, usado integer not null default 0 check (usado >= 0), "actualizadoEn" timestamp not null default now(),
  primary key ("userId", tipo, clave));
create table public."Product" (id text primary key default gen_random_uuid()::text, "userId" text not null references public."User"(id), "storeProductId" text, status "ProductStatus" not null default 'ACTIVE', "isMonitored" boolean not null default true);
create table public."UsuarioSinLimite" ("userId" text primary key references public."User"(id) on delete cascade, nota text);
-- Valores reales de PlanLimite y PlanCapacidad (01/01/2027)
insert into public."PlanLimite" values
 ('ENTERPRISE','BUSQUEDA','MES',3000,200),('ENTERPRISE','COTIZACION_ENVIO','MES',1000,150),('ENTERPRISE','FICHA','MES',250,40),('ENTERPRISE','IMPORTACION','MES',2000,150),
 ('PRO','BUSQUEDA','MES',1000,80),('PRO','COTIZACION_ENVIO','MES',300,50),('PRO','FICHA','MES',80,15),('PRO','IMPORTACION','MES',600,60),
 ('STARTER','BUSQUEDA','MES',300,30),('STARTER','COTIZACION_ENVIO','MES',60,15),('STARTER','FICHA','MES',20,5),('STARTER','IMPORTACION','MES',150,25),
 ('TRIAL','BUSQUEDA','MES',60,15),('TRIAL','COTIZACION_ENVIO','TOTAL',10,4),('TRIAL','FICHA','TOTAL',5,2),('TRIAL','IMPORTACION','TOTAL',20,10);
insert into public."PlanCapacidad" values ('TRIAL',5,3),('STARTER',10,5),('PRO',20,10),('ENTERPRISE',20,15);
-- consumir_cuota tal como está hoy en producción (pg_get_functiondef, 01/01/2027)
create or replace function public.consumir_cuota(p_user text, p_tipo text, p_cantidad integer default 1)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare
  v_plan "PlanTier"; v_lim public."PlanLimite"%rowtype; v_ahora timestamp := (now() at time zone 'utc');
  v_clave_v text; v_clave_d text; v_usado_v integer; v_usado_d integer;
begin
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 50 then return jsonb_build_object('permitido', false, 'motivo', 'cantidad'); end if;
  select plan into v_plan from public."User" where id = p_user;
  if v_plan is null then return jsonb_build_object('permitido', false, 'motivo', 'usuario'); end if;
  if exists (select 1 from public."UsuarioSinLimite" where "userId" = p_user) then return jsonb_build_object('permitido', true, 'plan', v_plan, 'sinLimite', true); end if;
  select * into v_lim from public."PlanLimite" where plan = v_plan and tipo = p_tipo;
  if not found then return jsonb_build_object('permitido', false, 'motivo', 'sin_limite'); end if;
  v_clave_v := case v_lim.ventana when 'TOTAL' then 'T' else 'M:' || to_char(v_ahora, 'YYYY-MM') end;
  v_clave_d := 'D:' || to_char(v_ahora, 'YYYY-MM-DD');
  perform pg_advisory_xact_lock(hashtextextended(p_user || ':' || p_tipo, 0));
  select coalesce(max(usado), 0) into v_usado_v from public."UsoCuota" where "userId" = p_user and tipo = p_tipo and clave = v_clave_v;
  select coalesce(max(usado), 0) into v_usado_d from public."UsoCuota" where "userId" = p_user and tipo = p_tipo and clave = v_clave_d;
  if v_usado_d + p_cantidad > v_lim."limiteDia" then
    return jsonb_build_object('permitido', false, 'motivo', 'dia', 'plan', v_plan, 'usadoDia', v_usado_d, 'limiteDia', v_lim."limiteDia", 'usadoVentana', v_usado_v, 'limiteVentana', v_lim."limiteVentana", 'ventana', v_lim.ventana);
  end if;
  if v_usado_v + p_cantidad > v_lim."limiteVentana" then
    return jsonb_build_object('permitido', false, 'motivo', 'ventana', 'plan', v_plan, 'usadoDia', v_usado_d, 'limiteDia', v_lim."limiteDia", 'usadoVentana', v_usado_v, 'limiteVentana', v_lim."limiteVentana", 'ventana', v_lim.ventana);
  end if;
  insert into public."UsoCuota" ("userId", tipo, clave, usado) values (p_user, p_tipo, v_clave_v, p_cantidad) on conflict ("userId", tipo, clave) do update set usado = public."UsoCuota".usado + p_cantidad, "actualizadoEn" = now();
  insert into public."UsoCuota" ("userId", tipo, clave, usado) values (p_user, p_tipo, v_clave_d, p_cantidad) on conflict ("userId", tipo, clave) do update set usado = public."UsoCuota".usado + p_cantidad, "actualizadoEn" = now();
  return jsonb_build_object('permitido', true, 'plan', v_plan, 'usadoDia', v_usado_d + p_cantidad, 'limiteDia', v_lim."limiteDia", 'usadoVentana', v_usado_v + p_cantidad, 'limiteVentana', v_lim."limiteVentana", 'ventana', v_lim.ventana);
end; $function$;

-- devolver_cuota tal como está hoy en producción (pg_get_functiondef, 01/01/2027): no depende del tipo
create or replace function public.devolver_cuota(p_user text, p_tipo text, p_cantidad integer default 1)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_ahora timestamp := (now() at time zone 'utc');
begin
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 50 then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user || ':' || p_tipo, 0));
  update public."UsoCuota" set usado = greatest(usado - p_cantidad, 0), "actualizadoEn" = now()
   where "userId" = p_user and tipo = p_tipo and clave in ('T', 'M:' || to_char(v_ahora, 'YYYY-MM'), 'D:' || to_char(v_ahora, 'YYYY-MM-DD'));
end; $function$;
