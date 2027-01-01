-- APLICADA el 01/01/2027 (DP4, oferta dormida). Planes 2027, paso 1 de 2: valores nuevos del tipo de plan.
-- Aditivo: no cambia ninguna cuenta. Va en su propio archivo porque Postgres no deja usar un valor nuevo de un enum en la misma
-- transacción en que se añade.
-- Marcha atrás: un valor de enum no se puede quitar sin rehacer el tipo; si se deshace la oferta, GRATIS y PREMIUM se quedan SIN USAR
-- (ninguna fila los tiene hasta que se active). Ver 900_marcha_atras.sql.
alter type public."PlanTier" add value if not exists 'GRATIS';
alter type public."PlanTier" add value if not exists 'PREMIUM';
