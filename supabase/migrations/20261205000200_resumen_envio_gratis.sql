-- Envío GRATIS en el resumen del catálogo (05/12/2026, v93).
-- AliExpress devuelve a veces una opción «gratis» SIN precio (`gratis: true`, `precio: null`). Desde v45 el resto de la app
-- la cuenta como 0, pero este resumen solo leía las opciones con un precio escrito y la saltaba: en la lámpara
-- 3256811555154868 a España quedaba como «más barata» la de 27,40 USD (AliExpress Premium) teniendo una estándar gratis.
-- Ahora una opción gratis sin precio cuenta como 0; una opción sin precio y sin «gratis» sigue sin contar (no se inventa).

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
    select distinct on (destino) destino, origen, precio, dmin, dmax from opc order by destino, precio asc, dmin asc nulls last
  ),
  rapido as (
    select distinct on (destino) destino, precio, dmin, dmax from opc where dmax is not null order by destino, dmax asc, precio asc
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

-- Relleno: solo los productos que tienen alguna opción gratis sin precio, sin tocar su fecha de actualización
alter table public."CatalogItem" disable trigger "tocar_updated_at_CatalogItem";

update public."CatalogItem" ci
   set "envioResumen" = public.catalogo_resumen_envio(d.ficha->'envio')
  from public."CatalogItemDetail" d
 where d."itemId" = ci.id::text
   and exists (
     select 1
       from jsonb_each(coalesce(d.ficha->'envio'->'porOrigen', '{}'::jsonb)) o
       cross join lateral jsonb_each(case when jsonb_typeof(o.value) = 'object' then o.value else '{}'::jsonb end) de
       cross join lateral jsonb_array_elements(case when jsonb_typeof(de.value->'opciones') = 'array' then de.value->'opciones' else '[]'::jsonb end) x
      where (x->>'gratis') = 'true' and (x->>'precio') is null
   );

alter table public."CatalogItem" enable trigger "tocar_updated_at_CatalogItem";
