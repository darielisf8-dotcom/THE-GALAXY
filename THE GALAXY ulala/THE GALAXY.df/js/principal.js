/* Utilidades compartidas: menú, mensajes, imágenes, validación y tarjetas de producto */
function escaparHTML(texto) {
  return String(texto).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatearPrecio(valor) {
  return 'RD$' + Number(valor).toLocaleString('es-DO');
}

function mostrarMensaje(texto) {
  let caja = document.getElementById('mensaje-flotante');
  if (!caja) {
    caja = document.createElement('div');
    caja.id = 'mensaje-flotante';
    caja.className = 'mensaje-flotante';
    caja.setAttribute('role', 'status');
    document.body.appendChild(caja);
  }
  caja.textContent = texto;
  caja.classList.add('visible');
  clearTimeout(caja.temporizador);
  caja.temporizador = setTimeout(() => caja.classList.remove('visible'), 2600);
}

function mostrarEstado(elemento, texto) {
  elemento.textContent = texto;
  elemento.hidden = false;
}

/* Si una imagen no existe, se oculta y se avisa qué archivo falta (sin deformar nada) */
function ocultarImagenFaltante(img) {
  img.hidden = true;
  img.parentElement.classList.add('imagen-faltante');
  img.parentElement.dataset.aviso = img.dataset.aviso;
}

function vigilarImagenes(raiz) {
  raiz.querySelectorAll('img[data-aviso]').forEach(img => {
    img.addEventListener('error', () => ocultarImagenFaltante(img), { once: true });
    if (img.complete && img.naturalWidth === 0) ocultarImagenFaltante(img);
  });
}

/* Validación de formularios */
function esCorreoValido(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
function esTelefonoValido(v) {
  const digitos = v.replace(/\D/g, '');
  return /^[\d\s()+-]+$/.test(v) && v.length <= 20 && digitos.length >= 10 && digitos.length <= 15;
}

function limpiarErrores(form) {
  form.querySelectorAll('.invalido').forEach(c => { c.classList.remove('invalido'); c.removeAttribute('aria-invalid'); });
  form.querySelectorAll('.campo-error').forEach(e => e.remove());
}

function mostrarError(campo, texto) {
  campo.classList.add('invalido');
  campo.setAttribute('aria-invalid', 'true');
  const error = document.createElement('small');
  error.className = 'campo-error';
  error.textContent = texto;
  campo.parentElement.appendChild(error);
}

/* reglas: [{ campo, opcional, vacio, validar, invalido }] */
function validarFormulario(form, reglas) {
  limpiarErrores(form);
  let primero = null;
  reglas.forEach(regla => {
    const campo = form.elements[regla.campo];
    const valor = campo.value.trim();
    let mensaje = '';
    if (!valor) { if (!regla.opcional) mensaje = regla.vacio; }
    else if (regla.validar && !regla.validar(valor)) mensaje = regla.invalido;
    if (mensaje) { mostrarError(campo, mensaje); primero = primero || campo; }
  });
  if (primero) primero.focus();
  return !primero;
}

/* Tarjetas de producto (usadas en inicio y catálogo) */
function crearTarjetaProducto(p, categorias) {
  const categoria = categorias.find(c => c.id === p.categoria);
  return `<article class="tarjeta-producto">
    <div class="producto-img"><img src="${escaparHTML(p.imagen)}" alt="${escaparHTML(p.nombre)}" loading="lazy" data-aviso="Falta ${escaparHTML(p.imagen)}"></div>
    <div class="producto-cuerpo">
      <span class="etiqueta">${escaparHTML(categoria ? categoria.nombre : '')}</span>
      <h3>${escaparHTML(p.nombre)}</h3>
      <p>${escaparHTML(p.descripcion)}</p>
      <div class="producto-pie">
        <span class="precio">${formatearPrecio(p.precio)}</span>
        <button type="button" class="boton" data-agregar="${p.id}">Agregar al carrito</button>
      </div>
    </div></article>`;
}

function mostrarProductos(contenedor, productos, categorias) {
  contenedor.innerHTML = productos.map(p => crearTarjetaProducto(p, categorias)).join('');
  vigilarImagenes(contenedor);
}

function iniciarMenu() {
  const boton = document.querySelector('.menu-boton');
  const nav = document.getElementById('menu-principal');
  if (!boton || !nav) return;
  boton.addEventListener('click', () => {
    boton.setAttribute('aria-expanded', String(nav.classList.toggle('abierto')));
  });
  nav.addEventListener('click', e => {
    if (e.target.closest('a')) { nav.classList.remove('abierto'); boton.setAttribute('aria-expanded', 'false'); }
  });
}

async function iniciarInicio() {
  const destacados = document.getElementById('destacados');
  const categoriasInicio = document.getElementById('categorias-inicio');
  if (!destacados || !categoriasInicio) return;
  const categorias = await obtenerCategorias();
  categoriasInicio.innerHTML = categorias.map(c => `<article class="panel">
    <h3>${escaparHTML(c.nombre)}</h3><p>${escaparHTML(c.descripcion)}</p>
    <a class="boton boton-secundario" href="catalogo.html#${escaparHTML(c.id)}">Ver ${escaparHTML(c.nombre.toLowerCase())}</a></article>`).join('');
  try {
    const productos = await obtenerProductos();
    mostrarProductos(destacados, productos.filter(p => p.destacado), categorias);
  } catch (error) {
    destacados.innerHTML = '<p class="estado estado-error" role="alert" style="grid-column:1/-1">No pudimos cargar los productos en este momento. Recarga la página o inténtalo más tarde.</p>';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  iniciarMenu();
  vigilarImagenes(document);
  iniciarInicio();
});
