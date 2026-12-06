-- THE GALAXY · Paso 4: función que registra pedidos de forma segura.
-- Ejecutar DESPUÉS de 00_tablas_seguridad_datos.sql, EN UNA CONSULTA APARTE (solo este archivo).
-- IMPORTANTE: antes de pulsar Run, baja al final del editor: la última línea debe ser  $fn$;
-- (Escrita sin "select ... into" porque el SQL Editor de Supabase lo confunde con crear tablas.)
-- El navegador envía SOLO datos del cliente, ids y cantidades. Los precios, el total y las
-- existencias los decide la base de datos. Todo ocurre en una sola transacción.

create or replace function public.crear_pedido(
  p_clave     uuid,
  p_nombre    text,
  p_telefono  text,
  p_correo    text,
  p_direccion text,
  p_notas     text,
  p_items     jsonb   -- [{"producto_id": 1, "cantidad": 2}, ...]
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_nombre     text := btrim(coalesce(p_nombre, ''));
  v_telefono   text := btrim(coalesce(p_telefono, ''));
  v_correo     text := lower(btrim(coalesce(p_correo, '')));
  v_direccion  text := btrim(coalesce(p_direccion, ''));
  v_notas      text := nullif(btrim(coalesce(p_notas, '')), '');
  v_cliente_id bigint;
  v_pedido     public.pedidos%rowtype;
  v_prod       public.productos%rowtype;
  v_fila       record;
  v_total      numeric(12,2) := 0;
begin
  if p_clave is null then
    raise exception 'datos_invalidos' using detail = 'clave', errcode = 'P0001';
  end if;

  -- Si este intento ya fue registrado, devuelve el mismo pedido (no crea un duplicado).
  v_pedido := (select p from public.pedidos p where p.clave_idempotencia = p_clave);
  if v_pedido.id is not null then
    return jsonb_build_object('pedido_id', v_pedido.id, 'total', v_pedido.total,
                              'estado', v_pedido.estado, 'repetido', true);
  end if;

  -- Validación de datos en el servidor
  if char_length(v_nombre) not between 3 and 120 then
    raise exception 'datos_invalidos' using detail = 'nombre', errcode = 'P0001';
  end if;
  if v_telefono !~ '^[0-9+()\s-]{10,20}$'
     or char_length(regexp_replace(v_telefono, '\D', '', 'g')) not between 10 and 15 then
    raise exception 'datos_invalidos' using detail = 'telefono', errcode = 'P0001';
  end if;
  if char_length(v_correo) > 254 or v_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then
    raise exception 'datos_invalidos' using detail = 'correo', errcode = 'P0001';
  end if;
  if char_length(v_direccion) not between 8 and 500 then
    raise exception 'datos_invalidos' using detail = 'direccion', errcode = 'P0001';
  end if;
  if v_notas is not null and char_length(v_notas) > 1000 then
    raise exception 'datos_invalidos' using detail = 'notas', errcode = 'P0001';
  end if;

  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'datos_invalidos' using detail = 'productos', errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'datos_invalidos' using detail = 'productos', errcode = 'P0001';
  end if;
  if exists (
       select 1 from jsonb_array_elements(p_items) as e
       where jsonb_typeof(e -> 'producto_id') is distinct from 'number'
          or jsonb_typeof(e -> 'cantidad')    is distinct from 'number'
          or coalesce(e ->> 'producto_id', '') !~ '^[0-9]{1,15}$'
          or coalesce(e ->> 'cantidad', '')    !~ '^[0-9]{1,3}$') then
    raise exception 'datos_invalidos' using detail = 'productos', errcode = 'P0001';
  end if;

  -- Pasada 1: comprueba productos y existencias (bloquea las filas) y calcula el total real.
  for v_fila in
    select (e ->> 'producto_id')::bigint as id, sum((e ->> 'cantidad')::int)::int as cant
    from jsonb_array_elements(p_items) as e
    group by 1
    order by 1
  loop
    if v_fila.cant not between 1 and 99 then
      raise exception 'datos_invalidos' using detail = 'cantidad', errcode = 'P0001';
    end if;
    perform pr.id from public.productos pr where pr.id = v_fila.id for update;
    v_prod := (select pr from public.productos pr where pr.id = v_fila.id);
    if v_prod.id is null or v_prod.estado is distinct from 'activo' then
      raise exception 'producto_no_disponible' using detail = v_fila.id::text, errcode = 'P0001';
    end if;
    if v_prod.existencias is not null and v_prod.existencias < v_fila.cant then
      raise exception 'sin_existencias' using detail = v_prod.nombre, errcode = 'P0001';
    end if;
    v_total := v_total + v_prod.precio * v_fila.cant;
  end loop;

  -- Cliente: se identifica por correo. Si ya existe, NO se sobrescriben sus datos.
  v_cliente_id := (select c.id from public.clientes c where c.correo = v_correo);
  if v_cliente_id is null then
    insert into public.clientes (nombre, correo, telefono)
    values (v_nombre, v_correo, v_telefono)
    on conflict (correo) do nothing;
    v_cliente_id := (select c.id from public.clientes c where c.correo = v_correo);
  end if;

  -- Pedido (si dos envíos idénticos llegan a la vez, solo uno se guarda)
  begin
    insert into public.pedidos (cliente_id, total, direccion_entrega, notas, clave_idempotencia)
    values (v_cliente_id, v_total, v_direccion, v_notas, p_clave);
  exception when unique_violation then
    v_pedido := (select p from public.pedidos p where p.clave_idempotencia = p_clave);
    return jsonb_build_object('pedido_id', v_pedido.id, 'total', v_pedido.total,
                              'estado', v_pedido.estado, 'repetido', true);
  end;
  v_pedido := (select p from public.pedidos p where p.clave_idempotencia = p_clave);

  -- Pasada 2: guarda los detalles con el precio actual y descuenta existencias.
  for v_fila in
    select (e ->> 'producto_id')::bigint as id, sum((e ->> 'cantidad')::int)::int as cant
    from jsonb_array_elements(p_items) as e
    group by 1
    order by 1
  loop
    v_prod := (select pr from public.productos pr where pr.id = v_fila.id);
    insert into public.detalles_pedido (pedido_id, producto_id, cantidad, precio_unitario, subtotal)
    values (v_pedido.id, v_prod.id, v_fila.cant, v_prod.precio, v_prod.precio * v_fila.cant);
    if v_prod.existencias is not null then
      update public.productos set existencias = existencias - v_fila.cant where id = v_prod.id;
    end if;
  end loop;

  return jsonb_build_object('pedido_id', v_pedido.id, 'total', v_pedido.total,
                            'estado', v_pedido.estado, 'repetido', false);
end;
$fn$;
