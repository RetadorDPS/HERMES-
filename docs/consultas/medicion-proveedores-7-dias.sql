-- Resumen de la medición de proveedores (SOLO LECTURA). Ejecutar en el proyecto DropshipPilot desde el 09/01/2027 UTC (el 08 todavía es una ventana parcial).
-- La medición empezó el 01/01/2027 a las 14:41 UTC: ese día está incompleto, por eso la ventana va del 02/01 al 08/01, los dos incluidos (UTC).

-- 1) Gasto por día y proveedor, y comparación con el contador antiguo (UsoProveedorDia). Diferencias = rutas que no cuenta uno de los dos
select coalesce(l.dia, u.dia) dia, coalesce(l.proveedor, u.proveedor) proveedor, l.llamadas, l.puntos puntos_estimados, l.errores, l.limites,
       round(l.ms_total::numeric / nullif(l.llamadas, 0)) ms_medio, l.ms_max, u.llamadas contador_antiguo
from (select dia, proveedor, sum(llamadas) llamadas, sum(puntos) puntos, sum(ms_total) ms_total, max(ms_max) ms_max,
             sum(llamadas) filter (where resultado = 'error') errores, sum(llamadas) filter (where resultado = 'limite') limites
      from "LlamadaProveedorDia" where dia between '2027-01-02' and '2027-01-08' group by 1, 2) l
full join (select * from "UsoProveedorDia" where dia between '2027-01-02' and '2027-01-08') u on u.dia = l.dia and u.proveedor = l.proveedor
order by 1, 2;

-- 2) Qué gasta más: origen, acción y dirección
select proveedor, origen, accion, endpoint, sum(llamadas) llamadas, sum(puntos) puntos_estimados,
       round(100.0 * sum(llamadas) / sum(sum(llamadas)) over (partition by proveedor), 1) pct,
       sum(llamadas) filter (where resultado <> 'ok') no_ok
from "LlamadaProveedorDia" where dia between '2027-01-02' and '2027-01-08' group by 1, 2, 3, 4 order by 1, 5 desc;

-- 3) Dato OFICIAL de la cuenta de CJ (incluye lo que gaste Retador si usa la misma cuenta)
select * from "CuentaProveedorEstado";

-- 4) Tamaño y crecimiento de la propia medición
select pg_size_pretty(pg_total_relation_size('"LlamadaProveedorDia"')) tamano, count(*) filas, count(distinct dia) dias from "LlamadaProveedorDia";
