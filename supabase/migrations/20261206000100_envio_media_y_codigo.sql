-- Envío: «más rápido» por la MEDIA del plazo y código del método de AliExpress en las fichas (06/12/2026, v94).
--
-- 1) El resumen del catálogo elegía el «más rápido» por el máximo de días. Eso engaña: AliExpress Premium a España de la
--    lámpara 3256811555154868 decía 18-22 días frente a 15-24 del estándar GRATIS (media 20 frente a 19,5). Ahora manda la
--    media ((mín + máx) / 2), como en `supabase/functions/_compartido/opciones-envio.ts`.
-- 2) AliExpress manda en cada método su código (`code`, p. ej. CAINIAO_STANDARD, el que se usa para crear el pedido) y si
--    tiene seguimiento (`tracking`), pero la ficha solo guardaba el nombre. `ali-catalogo` v27 ya los guarda; aquí se rellenan
--    las fichas existentes desde la respuesta original ya guardada en `raw` (sin llamar a AliExpress). Solo se añade lo que
--    está en esa respuesta: si no se encuentra el método, no se pone nada.

create or replace function public.catalogo_resumen_envio(p_envio jsonb)
returns jsonb
language sql
immutable
set search_path = public
as $$
  with crudo as (
    select d.key as destino,
           o.key as origen,
           case
             when (x->>'precio') ~ '^[0-9]+(\.[0-9]+)?$' then (x->>'precio')::numeric
             when (x->>'gratis') = 'true' and (x->>'precio') is null then 0::numeric
           end as precio,
           case when (x->>'diasMin') ~ '^[0-9]+$' then (x->>'diasMin')::int end as dmin,
           case when (x->>'diasMax') ~ '^[0-9]+$' then (x->>'diasMax')::int end as dmax
    from jsonb_each(coalesce(p_envio->'porOrigen', '{}'::jsonb)) o
    cross join lateral jsonb_each(case when jsonb_typeof(o.value) = 'object' then o.value else '{}'::jsonb end) d
    cross join lateral jsonb_array_elements(case when jsonb_typeof(d.value->'opciones') = 'array' then d.value->'opciones' else '[]'::jsonb end) x
  ),
  opc as (
    select * from crudo where precio is not null
  ),
  barato as (
    select distinct on (destino) destino, origen, precio, dmin, dmax from opc order by destino, precio asc, (dmin + dmax) asc nulls last, dmax asc nulls last
  ),
  rapido as (
    select distinct on (destino) destino, precio, dmin, dmax from opc where dmax is not null and dmin is not null order by destino, (dmin + dmax) asc, dmax asc, precio asc
  )
  select coalesce(
    jsonb_object_agg(
      b.destino,
      jsonb_build_object(
        'precio', b.precio, 'diasMin', b.dmin, 'diasMax', b.dmax, 'origen', b.origen,
        'rapido', (select jsonb_build_object('precio', r.precio, 'diasMin', r.dmin, 'diasMax', r.dmax) from rapido r where r.destino = b.destino)
      )
    ),
    '{}'::jsonb
  )
  from barato b;
$$;

-- Código y seguimiento de cada método de AliExpress, sacados de la respuesta original guardada (mismo destino, mismo almacén
-- y mismo nombre). Sin tocar la fecha de actualización de los productos.
alter table public."CatalogItem" disable trigger "tocar_updated_at_CatalogItem";

update public."CatalogItemDetail" d
   set ficha = jsonb_set(d.ficha, '{envio,porOrigen}', (
     select jsonb_object_agg(o.key, coalesce((
       select jsonb_object_agg(de.key,
         case when jsonb_typeof(de.value->'opciones') = 'array' and jsonb_array_length(de.value->'opciones') > 0 then
           jsonb_set(de.value, '{opciones}', (
             select jsonb_agg(x || coalesce((
               select jsonb_strip_nulls(jsonb_build_object(
                        'codigo', nullif(ro->>'code', ''),
                        'seguimiento', case when (ro->>'tracking') in ('true', 'false') then (ro->>'tracking')::boolean end))
                 from jsonb_array_elements(
                        case when jsonb_typeof(d.raw->'envio'->de.key->'aliexpress_ds_freight_query_response'->'result'->'delivery_options'->'delivery_option_d_t_o') = 'array'
                             then d.raw->'envio'->de.key->'aliexpress_ds_freight_query_response'->'result'->'delivery_options'->'delivery_option_d_t_o'
                             else '[]'::jsonb end) ro
                where ro->>'company' = x->>'nombre'
                  and coalesce(upper(ro->>'ship_from_country'), 'XX') = o.key
                limit 1), '{}'::jsonb) order by t.ord)
               from jsonb_array_elements(de.value->'opciones') with ordinality t(x, ord)))
         else de.value end)
         from jsonb_each(o.value) de), o.value))
       from jsonb_each(d.ficha->'envio'->'porOrigen') o))
  from public."CatalogItem" c
 where c.id::text = d."itemId"
   and c.provider = 'ALIEXPRESS'
   and jsonb_typeof(d.ficha->'envio'->'porOrigen') = 'object'
   and d.ficha->'envio'->'porOrigen' <> '{}'::jsonb
   and jsonb_typeof(d.raw->'envio') = 'object';

alter table public."CatalogItem" enable trigger "tocar_updated_at_CatalogItem";

-- Recalcular el resumen de TODOS los productos con la regla nueva (también CJ), sin tocar su fecha de actualización
alter table public."CatalogItem" disable trigger "tocar_updated_at_CatalogItem";
update public."CatalogItem" ci
   set "envioResumen" = public.catalogo_resumen_envio(d.ficha->'envio')
  from public."CatalogItemDetail" d
 where d."itemId" = ci.id::text
   and ci."envioResumen" is distinct from public.catalogo_resumen_envio(d.ficha->'envio');
alter table public."CatalogItem" enable trigger "tocar_updated_at_CatalogItem";
