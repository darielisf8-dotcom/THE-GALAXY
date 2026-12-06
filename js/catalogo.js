/* Catálogo: dibuja una sección por categoría con los productos de la base de datos */
document.addEventListener('DOMContentLoaded', async () => {
  const lista = document.getElementById('catalogo-lista');
  if (!lista) return;
  let productos, categorias;
  try {
    [productos, categorias] = await Promise.all([obtenerProductos(), obtenerCategorias()]);
  } catch (error) {
    lista.innerHTML = '<p class="estado estado-error" role="alert">No pudimos cargar el catálogo en este momento. Recarga la página o inténtalo más tarde.</p>';
    return;
  }
  lista.innerHTML = categorias.map(c => `<section class="categoria-bloque" id="${escaparHTML(c.id)}">
    <h2 class="titulo-seccion">${escaparHTML(c.nombre)}</h2>
    <p class="subtitulo">${escaparHTML(c.descripcion)}</p>
    <div class="rejilla" id="productos-${escaparHTML(c.id)}"></div></section>`).join('');
  categorias.forEach(c => {
    mostrarProductos(document.getElementById('productos-' + c.id), productos.filter(p => p.categoria === c.id), categorias);
  });
  if (location.hash) {
    const destino = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (destino) destino.scrollIntoView();
  }
});
