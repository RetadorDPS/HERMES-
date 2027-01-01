-- PROPUESTA (NO APLICADA). Requiere 002. Tope de productos activos de la oferta 2027 SIN carreras (revisión de ChatGPT, P1).
-- Antes: se contaba y luego se publicaba; dos publicaciones a la vez podían pasarse del tope. Ahora se RESERVA la plaza dentro de un
-- bloqueo por cuenta antes de llamar a Retador y se libera al terminar (bien o mal). Las cuentas «legado» y «sin límite» no tienen tope.
-- Una plaza reservada que nadie libera caduca a los 10 minutos (publicar tarda segundos).
create table if not exists public."ReservaActivo" (
  "userId"   text not null references public."User"(id) on delete cascade,
  clave      text not null,
  "creadoEn" timestamptz not null default now(),
  primary key ("userId", clave)
);
alter table public."ReservaActivo" enable row level security;
revoke all on public."ReservaActivo" from anon, authenticated;

create or replace function public.reservar_plaza_activo(p_user text, p_clave text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_cap jsonb; v_tope int; v_activos int; v_reservas int;
begin
  if p_clave is null or length(p_clave) < 1 or length(p_clave) > 120 then return jsonb_build_object('permitido', false, 'motivo', 'datos'); end if;
  if exists (select 1 from public."UsuarioSinLimite" where "userId" = p_user) then return jsonb_build_object('permitido', true, 'sinTope', true); end if;
  v_cap := public.capacidad_de_usuario(p_user);
  if v_cap is null then return jsonb_build_object('permitido', false, 'motivo', 'usuario'); end if;
  v_tope := nullif(v_cap->>'activos', '')::int;
  if v_tope is null then return jsonb_build_object('permitido', true, 'sinTope', true, 'version', v_cap->>'version'); end if;
  perform pg_advisory_xact_lock(hashtextextended('activos:' || p_user, 0));
  delete from public."ReservaActivo" where "userId" = p_user and "creadoEn" < now() - interval '10 minutes';
  if exists (select 1 from public."ReservaActivo" where "userId" = p_user and clave = p_clave) then
    return jsonb_build_object('permitido', true, 'repetida', true, 'tope', v_tope);
  end if;
  select count(*) into v_activos from public."Product"
   where "userId" = p_user and "storeProductId" is not null and status in ('ACTIVE', 'PAUSED', 'OUT_OF_STOCK', 'DRAFT');
  select count(*) into v_reservas from public."ReservaActivo" where "userId" = p_user;
  if v_activos + v_reservas >= v_tope then
    return jsonb_build_object('permitido', false, 'motivo', 'tope', 'tope', v_tope, 'activos', v_activos, 'enCurso', v_reservas);
  end if;
  insert into public."ReservaActivo" ("userId", clave) values (p_user, p_clave);
  return jsonb_build_object('permitido', true, 'tope', v_tope, 'activos', v_activos + v_reservas + 1);
end;
$$;

create or replace function public.liberar_plaza_activo(p_user text, p_clave text)
returns void language sql security definer set search_path = public as $$
  delete from public."ReservaActivo" where "userId" = p_user and clave = p_clave;
$$;

revoke all on function public.reservar_plaza_activo(text, text), public.liberar_plaza_activo(text, text) from public, anon, authenticated;
grant execute on function public.reservar_plaza_activo(text, text), public.liberar_plaza_activo(text, text) to service_role;
