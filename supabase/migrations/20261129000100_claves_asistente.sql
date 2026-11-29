-- v85: claves personales para conectar un asistente de IA (Claude, ChatGPT…) al MCP de DropshipPilot (función `mcp`).
-- Cada clave actúa COMO SU DUEÑO: gasta su cupo del plan y solo ve y toca lo suyo. Se guarda solo la huella SHA-256,
-- nunca la clave (se enseña una vez al crearla). El dueño la puede anular cuando quiera. Máximo 5 activas por persona.

create table if not exists public."ClaveAsistente" (
  id uuid primary key default gen_random_uuid(),
  "userId" text not null,
  nombre text not null default 'Mi asistente',
  huella text not null unique,
  prefijo text not null,
  "creadaEn" timestamptz not null default now(),
  "ultimoUso" timestamptz,
  "anuladaEn" timestamptz
);
create index if not exists "ClaveAsistente_userId_idx" on public."ClaveAsistente" ("userId");

alter table public."ClaveAsistente" enable row level security;
-- Cada persona ve sus claves (sin la huella); nadie las escribe directamente: solo con las funciones de abajo
revoke all on public."ClaveAsistente" from anon, authenticated;
grant select (id, nombre, prefijo, "creadaEn", "ultimoUso", "anuladaEn") on public."ClaveAsistente" to authenticated;
drop policy if exists "ver mis claves de asistente" on public."ClaveAsistente";
create policy "ver mis claves de asistente" on public."ClaveAsistente" for select to authenticated using ("userId" = auth.uid()::text);

-- Crea una clave y la devuelve UNA vez (texto «dsp_mcp_…»). Guarda solo su huella.
create or replace function public.asistente_crear_clave(p_nombre text default null)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid text := auth.uid()::text;
  v_clave text;
  v_id uuid;
begin
  if v_uid is null then raise exception 'Sesión no válida'; end if;
  if (select count(*) from "ClaveAsistente" where "userId" = v_uid and "anuladaEn" is null) >= 5 then
    raise exception 'Ya tienes 5 claves activas: anula alguna antes de crear otra';
  end if;
  v_clave := 'dsp_mcp_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into "ClaveAsistente" ("userId", nombre, huella, prefijo)
  values (v_uid, left(coalesce(nullif(trim(p_nombre), ''), 'Mi asistente'), 60), encode(extensions.digest(v_clave, 'sha256'), 'hex'), left(v_clave, 14))
  returning id into v_id;
  return json_build_object('id', v_id, 'clave', v_clave);
end;
$$;

-- Anula una clave propia (deja de funcionar al momento)
create or replace function public.asistente_anular_clave(p_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  update "ClaveAsistente" set "anuladaEn" = now()
   where id = p_id and "userId" = auth.uid()::text and "anuladaEn" is null
  returning true;
$$;

revoke all on function public.asistente_crear_clave(text) from public, anon;
revoke all on function public.asistente_anular_clave(uuid) from public, anon;
grant execute on function public.asistente_crear_clave(text) to authenticated;
grant execute on function public.asistente_anular_clave(uuid) to authenticated;
