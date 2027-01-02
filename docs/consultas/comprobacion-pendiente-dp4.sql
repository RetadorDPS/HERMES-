-- Comprobación pendiente de DP4 (SOLO LECTURA). Ejecutar en el proyecto DropshipPilot (zucoorfalpylffustiax) la próxima vez que esté conectado.
-- No se pudo hacer el 01/01/2027 porque el conector ya era el de Retador.

-- 1) Cuentas: todas en 'legado' y la llave de la oferta 'apagada'
select (select json_object_agg("planVersion", n) from (select "planVersion", count(*) n from public."User" group by 1) v) versiones,
       (select json_agg(a) from public."PlanOfertaActivacion" a) llave,
       (select count(*) from public."ReservaActivo") reservas;

-- 2) Medición frente al contador antiguo. El 01/01 es parcial: antes de las 14:41 UTC solo contaba el antiguo (CJ 3 y AliExpress 16)
select u.dia, u.proveedor, u.llamadas contador_antiguo, u.rechazos, l.llamadas medidas, l.no_ok
from public."UsoProveedorDia" u
left join (select dia, proveedor, sum(llamadas) llamadas, sum(llamadas) filter (where resultado <> 'ok') no_ok from public."LlamadaProveedorDia" group by 1, 2) l
  on l.dia = u.dia and l.proveedor = u.proveedor
where u.dia >= '2027-01-01' order by 1, 2;

-- 3) Dato oficial de la cuenta de CJ (tiene que haber una fila tras la primera respuesta de CJ que lo traiga)
select * from public."CuentaProveedorEstado";

-- 4) Vigilante v7: 200, sin fallos y fueraDelPlan 0. Solo se guardan las respuestas de las últimas horas
select created, status_code, left(content, 400) respuesta from net._http_response where content like '%barrido programado%' order by id desc limit 40;

-- 5) Retrasados: un producto vigilado no debería llevar más de una hora pendiente sin motivo
select c.provider, count(*) vigilados, count(*) filter (where c."refreshDueAt" < (now() at time zone 'utc') - interval '1 hour') retrasados, max(c."lastSyncedAt") ultima_revision
from public."CatalogItem" c where c."externalId" in (select "supplierProductId" from public."Product" where "isMonitored") group by 1;
