-- Límite real por pedido y precio por volumen de cada variante de AliExpress (06/12/2026, v97).
-- `ds.product.get` informa por variante `buy_amount_limit_set_by_promotion` con `limit_strategy = create_order_fail` (si se piden más
-- unidades, AliExpress RECHAZA el pedido) y `wholesale_price_tiers` (precio por unidad desde N unidades). `ali-catalogo` v29 ya los guarda
-- en la ficha (`limiteCompra`, `preciosVolumen`); aquí se rellenan las fichas existentes desde la respuesta original guardada en
-- `raw.producto` (sin llamar a AliExpress). Sin límite en la respuesta → `limiteCompra: null` (no hay tope de oferta; nunca un 1 inventado).
alter table public."CatalogItem" disable trigger "tocar_updated_at_CatalogItem";

update public."CatalogItemDetail" d
   set ficha = jsonb_set(d.ficha, '{variantes}', (
     select jsonb_agg(
              v
              || jsonb_build_object('limiteCompra', (
                   select case when s->>'limit_strategy' = 'create_order_fail' and (s->>'buy_amount_limit_set_by_promotion') ~ '^[0-9]+$'
                                    and (s->>'buy_amount_limit_set_by_promotion')::int >= 1
                               then (s->>'buy_amount_limit_set_by_promotion')::int end
                     from jsonb_array_elements(d.raw->'producto'->'ae_item_sku_info_dtos'->'ae_item_sku_info_d_t_o') s
                    where s->>'sku_id' = v->>'vid' limit 1))
              || coalesce((
                   select case when count(*) > 0 then jsonb_build_object('preciosVolumen', jsonb_agg(jsonb_build_object('desde', (w->>'min_quantity')::int, 'precio', (w->>'wholesale_price')::numeric) order by (w->>'min_quantity')::int)) end
                     from jsonb_array_elements(d.raw->'producto'->'ae_item_sku_info_dtos'->'ae_item_sku_info_d_t_o') s,
                          jsonb_array_elements(case when jsonb_typeof(s->'wholesale_price_tiers'->'wholesale_price') = 'array' then s->'wholesale_price_tiers'->'wholesale_price' else '[]'::jsonb end) w
                    where s->>'sku_id' = v->>'vid' and (w->>'min_quantity') ~ '^[0-9]+$' and (w->>'min_quantity')::int >= 2
                      and (w->>'wholesale_price') ~ '^[0-9]+(\.[0-9]+)?$' and (w->>'wholesale_price')::numeric > 0), '{}'::jsonb)
            order by t.ord)
       from jsonb_array_elements(d.ficha->'variantes') with ordinality t(v, ord)))
  from public."CatalogItem" c
 where c.id::text = d."itemId"
   and c.provider = 'ALIEXPRESS'
   and jsonb_typeof(d.ficha->'variantes') = 'array' and jsonb_array_length(d.ficha->'variantes') > 0
   and jsonb_typeof(d.raw->'producto'->'ae_item_sku_info_dtos'->'ae_item_sku_info_d_t_o') = 'array';

alter table public."CatalogItem" enable trigger "tocar_updated_at_CatalogItem";
