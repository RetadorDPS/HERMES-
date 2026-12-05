-- Fase B del plan de proveedores: tabla de proveedores y de sus capacidades (contrato común en docs/contrato-conectores.md).
-- Estado de cada capacidad: «verificada» SOLO si se probó con la API oficial y credenciales reales; lo que dice el registro de
-- Daniel sin probar queda «por_verificar». Solo el administrador las lee y escribe (no llevan datos para vendedores).

create table if not exists public."Proveedor" (
  codigo      text primary key,
  nombre      text not null,
  web         text,
  tipo        text not null check (tipo in ('dropshipping', 'mayorista', 'agente', 'datos', 'logistica')),
  activo      boolean not null default false,          -- true = tiene conector funcionando en DropshipPilot
  funcion     text,                                     -- función de Supabase del conector (cj-catalogo, ali-catalogo…)
  prioridad   text,
  notas       text,
  "creadoEn"      timestamp without time zone not null default now(),
  "actualizadoEn" timestamp without time zone not null default now()
);

create table if not exists public."ProveedorCapacidad" (
  proveedor   text not null references public."Proveedor"(codigo) on update cascade on delete cascade,
  operacion   text not null check (operacion in ('buscar', 'importar', 'detalle', 'envio', 'existencias', 'refrescar', 'pedido', 'pago', 'seguimiento', 'cancelacion')),
  estado      text not null default 'por_verificar' check (estado in ('verificada', 'por_verificar', 'no_tiene')),
  "hechoPor"  text not null default 'dropshippilot' check ("hechoPor" in ('dropshippilot', 'retador')),
  "verificadaEn" date,
  nota        text,
  primary key (proveedor, operacion)
);

alter table public."Proveedor" enable row level security;
alter table public."ProveedorCapacidad" enable row level security;
revoke all on public."Proveedor" from anon, authenticated;
revoke all on public."ProveedorCapacidad" from anon, authenticated;
grant select, insert, update, delete on public."Proveedor" to authenticated;
grant select, insert, update, delete on public."ProveedorCapacidad" to authenticated;
drop policy if exists "proveedor_solo_administrador" on public."Proveedor";
create policy "proveedor_solo_administrador" on public."Proveedor" for all to authenticated using (private.es_admin()) with check (private.es_admin());
drop policy if exists "capacidad_solo_administrador" on public."ProveedorCapacidad";
create policy "capacidad_solo_administrador" on public."ProveedorCapacidad" for all to authenticated using (private.es_admin()) with check (private.es_admin());

-- Proveedores: los dos con conector y los demás del registro de Daniel (02/12/2026), inactivos
insert into public."Proveedor" (codigo, nombre, web, tipo, activo, funcion, prioridad, notas) values
  ('CJ_DROPSHIPPING', 'CJ Dropshipping', 'cjdropshipping.com', 'dropshipping', true, 'cj-catalogo', 'Máxima', 'Conector completo de catálogo. La compra la hace Retador.'),
  ('ALIEXPRESS', 'AliExpress', 'aliexpress.com', 'dropshipping', true, 'ali-catalogo', 'Máxima', 'Conector completo de catálogo (cuenta autorizada). La compra la hace Retador.'),
  ('ALIBABA_1688', '1688', '1688.com', 'mayorista', false, null, 'Máxima', 'Según el registro: alternativa con catálogo de API.SH y compra por el abastecimiento de CJ. Sin verificar.'),
  ('YIWUGO', 'Yiwugo', 'en.yiwugo.com', 'mayorista', false, null, 'Muy alta', 'Según el registro: programa API por acuerdo comercial (overseas@yiwugo.com). Sin verificar.'),
  ('ALIBABA', 'Alibaba.com (ICBU-DropShipping)', 'alibaba.com', 'mayorista', false, null, 'Muy alta', 'Según el registro: acceso completo pendiente de aprobación. Sin verificar.'),
  ('EPROLO', 'EPROLO', 'eprolo.com', 'dropshipping', false, null, 'Muy alta', 'Según el registro: documentación a pedir al representante. Sin verificar.'),
  ('BANGGOOD', 'Banggood', 'banggood.com', 'dropshipping', false, null, 'Muy alta', 'Según el registro: programa de dropshipping gratuito. Sin verificar.'),
  ('TVCMALL', 'TVCMALL', 'tvcmall.com', 'dropshipping', false, null, 'Muy alta', 'Según el registro: API con aprobación; imágenes sin marca de agua con condiciones. Sin verificar.'),
  ('HYPERSKU', 'HyperSKU', 'hypersku.com', 'dropshipping', false, null, 'Alta', 'Según el registro: Open API y billetera; catálogo completo por API sin confirmar. Sin verificar.'),
  ('SUNSKY', 'SUNSKY', 'sunsky-online.com', 'mayorista', false, null, 'Alta', 'Según el registro: catálogo y pedidos. Sin verificar.'),
  ('SALEYEE', 'SaleYee', 'global.saleyee.com', 'dropshipping', false, null, 'Media', 'Según el registro: solo cuentas Business. Sin verificar.'),
  ('CHINAGOODS', 'Chinagoods', 'chinagoods.com', 'mayorista', false, null, 'Media', 'Según el registro: API pública no confirmada.'),
  ('DHGATE', 'DHgate', 'dhgate.com', 'mayorista', false, null, 'Media', 'Según el registro: catálogo por terceros; API de compra sin verificar.'),
  ('BUYCN', 'BUYCN', 'buycn.com', 'agente', false, null, 'Media', 'Según el registro: agente de compras con MCP de búsqueda. Sin verificar.'),
  ('API_SH', 'API.SH', 'api.sh', 'datos', false, null, 'Alta', 'Según el registro: datos del catálogo de 1688, sin compras; plan gratuito por revalidar y condiciones de uso comercial por leer.'),
  ('JTLGO', 'JTLGO', 'jtlgo.com', 'logistica', false, null, 'Futura', 'Según el registro: cuesta créditos; para cuando haya ingresos.'),
  ('ELIM', 'Elim API', 'elim.asia', 'datos', false, null, 'Futura', 'Según el registro: de pago (100 consultas de prueba); para cuando haya ingresos.')
on conflict (codigo) do nothing;

-- Capacidades de CJ y AliExpress: lo que funciona hoy en producción con llamadas reales
insert into public."ProveedorCapacidad" (proveedor, operacion, estado, "hechoPor", "verificadaEn", nota)
select p.codigo, o.operacion, o.estado, o.hecho, o.fecha::date, o.nota
from (values ('CJ_DROPSHIPPING'), ('ALIEXPRESS')) p(codigo)
cross join (values
  ('buscar', 'verificada', 'dropshippilot', '2026-11-27', 'Búsqueda en vivo (v74).'),
  ('importar', 'verificada', 'dropshippilot', '2026-11-27', 'Por enlace y desde el buscador.'),
  ('detalle', 'verificada', 'dropshippilot', '2026-11-02', 'Ficha completa con variantes, existencias y peso.'),
  ('envio', 'verificada', 'dropshippilot', '2026-11-02', 'Cotización por país y almacén.'),
  ('existencias', 'verificada', 'dropshippilot', '2026-11-02', 'Por variante dentro de la ficha y del monitor.'),
  ('refrescar', 'verificada', 'dropshippilot', '2026-12-02', 'Monitor cada 10 min, en serie y con presupuesto.'),
  ('pedido', 'por_verificar', 'retador', null, 'Lo hace Retador (contratos 1.7 y 1.8). Aún no ha habido ningún pedido real.'),
  ('pago', 'por_verificar', 'retador', null, 'Retador paga al proveedor. Aún no ha habido ningún pedido real.'),
  ('seguimiento', 'por_verificar', 'retador', null, 'Lo informa Retador. Aún no ha habido ningún pedido real.'),
  ('cancelacion', 'por_verificar', 'retador', null, 'Sin acordar ni probar.')
) o(operacion, estado, hecho, fecha, nota)
on conflict (proveedor, operacion) do nothing;

-- Los demás: todo por verificar (lo que dice el registro va en las notas del proveedor)
insert into public."ProveedorCapacidad" (proveedor, operacion, estado, "hechoPor", nota)
select p.codigo, o.operacion, 'por_verificar',
       case when o.operacion in ('pedido', 'pago', 'seguimiento', 'cancelacion') then 'retador' else 'dropshippilot' end,
       null
from public."Proveedor" p
cross join (values ('buscar'), ('importar'), ('detalle'), ('envio'), ('existencias'), ('refrescar'), ('pedido'), ('pago'), ('seguimiento'), ('cancelacion')) o(operacion)
where not p.activo
on conflict (proveedor, operacion) do nothing;
