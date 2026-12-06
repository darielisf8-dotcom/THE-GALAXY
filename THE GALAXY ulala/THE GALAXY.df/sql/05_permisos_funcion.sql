-- THE GALAXY · Paso 5: permisos de la función crear_pedido.
-- Ejecutar DESPUÉS de 04_funcion_crear_pedido.sql, en una consulta aparte.
-- Solo esta función puede ser llamada desde el sitio para crear pedidos.

revoke all on function public.crear_pedido(uuid, text, text, text, text, text, jsonb) from public;
grant execute on function public.crear_pedido(uuid, text, text, text, text, text, jsonb) to anon, authenticated;
