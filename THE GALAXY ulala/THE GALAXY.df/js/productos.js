/* Productos y categorías.
   - Los PRODUCTOS (nombre, precio, imagen, etc.) se leen de Supabase (ver js/supabase.js).
   - Las CATEGORÍAS son textos de presentación del sitio y se quedan aquí. */
const CATEGORIAS = [
  { id: 'sprays', nombre: 'Aromatizantes en spray', descripcion: 'Aromatizantes ambientales para perfumar tus espacios cuando lo necesites.' },
  { id: 'velas', nombre: 'Velas aromáticas', descripcion: 'Velas aromáticas para dar un aroma agradable a tu ambiente.' }
];

let productosEnMemoria = null; // evita pedir los mismos productos varias veces en una página

function obtenerCategorias() { return Promise.resolve(CATEGORIAS); }

function obtenerProductos() {
  if (!productosEnMemoria) {
    productosEnMemoria = obtenerProductosSupabase().catch(error => { productosEnMemoria = null; throw error; });
  }
  return productosEnMemoria;
}

async function obtenerProductoPorId(id) {
  const productos = await obtenerProductos();
  return productos.find(p => p.id === id);
}
