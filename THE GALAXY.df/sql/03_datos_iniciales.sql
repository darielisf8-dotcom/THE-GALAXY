-- THE GALAXY · Paso 3: productos iniciales (mismos precios, aromas, textos e imágenes del sitio).
-- Ejecutar DESPUÉS de 02_seguridad_rls.sql. No pisa productos que ya existan.

insert into public.productos (id, nombre, categoria, aroma, descripcion, precio, imagen, destacado) values
  (1, 'Spray de Fresa', 'sprays', 'fresa', 'Aromatizante ambiental con agradable aroma a fresa.', 150, 'img/spray-fresa.png', true),
  (2, 'Spray de Menta', 'sprays', 'menta', 'Aromatizante ambiental con agradable aroma a menta.', 150, 'img/spray-menta.png', false),
  (3, 'Spray de Uva',   'sprays', 'uva',   'Aromatizante ambiental con agradable aroma a uva.',   150, 'img/spray-uva.png',   false),
  (4, 'Vela de Fresa',  'velas',  'fresa', 'Vela aromática con agradable aroma a fresa.',         200, 'img/vela-fresa.png',  false),
  (5, 'Vela de Menta',  'velas',  'menta', 'Vela aromática con agradable aroma a menta.',         200, 'img/vela-menta.png',  true),
  (6, 'Vela de Uva',    'velas',  'uva',   'Vela aromática con agradable aroma a uva.',           200, 'img/vela-uva.png',    true)
on conflict (id) do nothing;

-- Ajusta el contador de IDs para que los próximos productos empiecen en 7.
select setval(pg_get_serial_sequence('public.productos', 'id'), (select max(id) from public.productos));

-- EXISTENCIAS: están vacías (NULL = sin control de inventario).
-- Cuando tengas las cantidades reales, quita los "--" y ajusta los números:
-- update public.productos set existencias = 0 where id = 1;  -- Spray de Fresa
-- update public.productos set existencias = 0 where id = 2;  -- Spray de Menta
-- update public.productos set existencias = 0 where id = 3;  -- Spray de Uva
-- update public.productos set existencias = 0 where id = 4;  -- Vela de Fresa
-- update public.productos set existencias = 0 where id = 5;  -- Vela de Menta
-- update public.productos set existencias = 0 where id = 6;  -- Vela de Uva
