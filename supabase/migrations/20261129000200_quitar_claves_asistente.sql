-- v86: el asistente de IA va DENTRO del MCP de Retador (un solo MCP para el vendedor). Las claves personales de v85 ya no
-- se usan: la función `mcp` solo atiende llamadas firmadas por el servidor de Retador. La tabla estaba vacía (la única clave
-- fue una de prueba, ya borrada).
drop function if exists public.asistente_crear_clave(text);
drop function if exists public.asistente_anular_clave(uuid);
drop table if exists public."ClaveAsistente";
