-- Marcha atrás SOLO de la medición (003, aplicada el 01/01/2027). BORRA los datos medidos: no ejecutar al deshacer los planes.
-- Registro de llamadas físicas (003): se quita sin tocar nada más (las funciones desplegadas siguen funcionando: su volcado falla en silencio)
drop function if exists public.registrar_llamadas_proveedor(jsonb, jsonb);
drop table if exists public."LlamadaProveedorDia";
drop table if exists public."CuentaProveedorEstado";

