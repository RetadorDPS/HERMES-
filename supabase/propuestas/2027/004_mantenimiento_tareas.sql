-- PROPUESTA (NO APLICADA). Mantenimiento de las tareas programadas (D3 de la misión de cierre). Dos partes, cada una con su permiso.

-- ═══ Parte A: limpieza del historial de tareas programadas (cron.job_run_details) ═══
-- Medido el 01/01/2027 (solo lectura): 12 MB (un 27 % de la base), 14.820 filas desde el 19/10/2026, 0 fallidas;
-- 12.132 tienen más de 14 días (monitor 6.530, barrido de pedidos 4.889 y 713 de tareas ya borradas).
-- 1) SIMULACIÓN (no borra nada): cuántas filas se irían
select count(*) as se_borrarian, pg_size_pretty(pg_total_relation_size('cron.job_run_details')) as tamano_hoy
from cron.job_run_details where end_time < now() - interval '14 days';
-- 2) Limpieza real (solo con permiso de Daniel): borrar lo de más de 14 días y programar la limpieza diaria a las 03:17 UTC.
--    El espacio en disco se recupera poco a poco (autovacuum); no hace falta VACUUM FULL (bloquearía la tabla).
-- delete from cron.job_run_details where end_time < now() - interval '14 days';
-- select cron.schedule('limpiar-historial-tareas', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '14 days'$$);

-- ═══ Parte B: barrido de pedidos de seguridad cada 6 h (en vez de cada 30 min) ═══
-- Hoy el barrido corre 48 veces al día aunque no hay ningún pedido (0 en la base) y pide a Retador la lista de pedidos de cada tienda.
-- El camino principal es el aviso firmado `pedido_nuevo` de Retador, que NUNCA ha llegado todavía (0 avisos de pedido).
-- ORDEN OBLIGATORIO: 1) Retador manda un `pedido_nuevo` de PRUEBA firmado y llega aquí; 2) se comprueba que el pedido entra;
-- 3) solo entonces se baja el barrido a cada 6 h y se añade el reintento de avisos pendientes cada hora. Antes, NO tocar.
-- select cron.alter_job((select jobid from cron.job where jobname = 'pedidos-barrido'), schedule := '23 */6 * * *');
-- Reintento de avisos que fallaron o se quedaron a medias (acción interna `reintentar_pendientes` de retador-avisos, con la clave
-- de servicio guardada en el almacén de secretos; mismo patrón que las tareas actuales, nunca la clave en el texto de la tarea):
-- select cron.schedule('avisos-reintento', '41 * * * *', $$ ... net.http_post(... '/functions/v1/retador-avisos', '{"accion":"reintentar_pendientes"}' ...) $$);
