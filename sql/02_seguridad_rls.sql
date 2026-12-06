-- THE GALAXY · Paso 2: seguridad (RLS y permisos).
-- Ejecutar DESPUÉS de 01_tablas.sql.
-- Resultado: el público solo puede LEER productos activos y ENVIAR mensajes de contacto.
-- Clientes, pedidos y detalles no son accesibles desde el sitio (solo mediante crear_pedido).

alter table public.productos         enable row level security;
alter table public.clientes          enable row level security;
alter table public.pedidos           enable row level security;
alter table public.detalles_pedido   enable row level security;
alter table public.mensajes_contacto enable row level security;

-- Quita cualquier permiso previo del público y concede solo lo necesario.
revoke all on public.productos, public.clientes, public.pedidos,
              public.detalles_pedido, public.mensajes_contacto from anon, authenticated;

grant select on public.productos to anon, authenticated;
-- El público solo puede escribir estas 4 columnas; estado y fecha los pone la base de datos.
grant insert (nombre, correo, asunto, mensaje) on public.mensajes_contacto to anon, authenticated;

drop policy if exists productos_lectura_publica on public.productos;
create policy productos_lectura_publica on public.productos
  for select to anon, authenticated
  using (estado = 'activo');

drop policy if exists mensajes_envio_publico on public.mensajes_contacto;
create policy mensajes_envio_publico on public.mensajes_contacto
  for insert to anon, authenticated
  with check (true);

-- Sin políticas para clientes, pedidos y detalles_pedido: acceso público bloqueado.
-- Nadie del público puede modificar ni borrar productos (no hay permisos ni políticas de escritura).
