/* Lógica del carrito. Se guarda solo { id, cantidad }; los datos del producto vienen de productos.js */
const CLAVE_CARRITO = 'the-galaxy-carrito';
const CANTIDAD_MAXIMA = 99;

function obtenerCarrito() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_CARRITO));
    return Array.isArray(datos) ? datos.filter(i => i && Number.isInteger(i.id) && Number.isInteger(i.cantidad) && i.cantidad > 0) : [];
  } catch (e) { return []; }
}

function guardarCarrito(carrito) {
  try { localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito)); } catch (e) { /* almacenamiento no disponible */ }
  actualizarContador();
}

function agregarAlCarrito(id) {
  const carrito = obtenerCarrito();
  const item = carrito.find(i => i.id === id);
  if (item) item.cantidad = Math.min(item.cantidad + 1, CANTIDAD_MAXIMA);
  else carrito.push({ id, cantidad: 1 });
  guardarCarrito(carrito);
}

function cambiarCantidad(id, cambio) {
  const carrito = obtenerCarrito();
  const item = carrito.find(i => i.id === id);
  if (!item) return;
  item.cantidad = Math.min(item.cantidad + cambio, CANTIDAD_MAXIMA);
  guardarCarrito(carrito.filter(i => i.cantidad > 0));
}

function eliminarDelCarrito(id) { guardarCarrito(obtenerCarrito().filter(i => i.id !== id)); }
function vaciarCarrito() { guardarCarrito([]); }
function contarArticulos() { return obtenerCarrito().reduce((suma, i) => suma + i.cantidad, 0); }

function actualizarContador() {
  const total = contarArticulos();
  document.querySelectorAll('[data-contador-carrito]').forEach(el => { el.textContent = total; el.hidden = total === 0; });
}

/* Botones "Agregar al carrito" de cualquier página */
document.addEventListener('click', async e => {
  const boton = e.target.closest('[data-agregar]');
  if (!boton) return;
  const id = Number(boton.dataset.agregar);
  try {
    const producto = await obtenerProductoPorId(id);
    if (!producto) return;
    agregarAlCarrito(id);
    mostrarMensaje(producto.nombre + ' se agregó al carrito.');
  } catch (error) {
    mostrarMensaje('No se pudo agregar el producto. Inténtalo de nuevo.');
  }
});

/* Página del carrito */
async function dibujarCarrito() {
  const aviso = document.getElementById('carrito-error');
  let productos;
  try {
    productos = await obtenerProductos();
  } catch (error) {
    document.getElementById('carrito-vacio').hidden = true;
    document.getElementById('carrito-contenido').hidden = true;
    if (aviso) { aviso.textContent = 'No pudimos cargar los precios en este momento. Recarga la página o inténtalo más tarde.'; aviso.hidden = false; }
    return;
  }
  if (aviso) aviso.hidden = true;
  const items = obtenerCarrito().map(i => ({ p: productos.find(x => x.id === i.id), cantidad: i.cantidad })).filter(i => i.p);
  const vacio = items.length === 0;
  document.getElementById('carrito-vacio').hidden = !vacio;
  document.getElementById('carrito-contenido').hidden = vacio;
  if (vacio) return;
  const lista = document.getElementById('carrito-lista');
  lista.innerHTML = items.map(({ p, cantidad }) => `<article class="carrito-item">
    <div class="item-img"><img src="${escaparHTML(p.imagen)}" alt="${escaparHTML(p.nombre)}" data-aviso="Falta imagen"></div>
    <div class="item-info"><h3>${escaparHTML(p.nombre)}</h3><p>${formatearPrecio(p.precio)} c/u</p></div>
    <div class="cantidad" role="group" aria-label="Cantidad de ${escaparHTML(p.nombre)}">
      <button type="button" data-restar="${p.id}" aria-label="Disminuir cantidad">−</button>
      <span>${cantidad}</span>
      <button type="button" data-sumar="${p.id}" aria-label="Aumentar cantidad">+</button></div>
    <p class="item-subtotal">${formatearPrecio(p.precio * cantidad)}</p>
    <button type="button" class="boton-texto item-eliminar" data-eliminar="${p.id}">Eliminar</button></article>`).join('');
  vigilarImagenes(lista);
  document.getElementById('carrito-total').textContent = formatearPrecio(items.reduce((s, i) => s + i.p.precio * i.cantidad, 0));
}

/* ---- Pedido: se guarda en Supabase; solo se confirma si el servidor lo registró ---- */
const CLAVE_INTENTO = 'the-galaxy-intento-pedido';
let intentoEnMemoria = null;

function generarUUID() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
}

/* Un mismo pedido (mismos datos y productos) reutiliza la misma clave, así un reintento
   después de una falla de conexión nunca crea un pedido duplicado. */
function claveDeIntento(datos, items) {
  const firma = JSON.stringify([datos, items]);
  if (!intentoEnMemoria) {
    try { intentoEnMemoria = JSON.parse(sessionStorage.getItem(CLAVE_INTENTO)); } catch (e) { intentoEnMemoria = null; }
  }
  if (intentoEnMemoria && intentoEnMemoria.firma === firma) return intentoEnMemoria.clave;
  intentoEnMemoria = { firma, clave: generarUUID() };
  try { sessionStorage.setItem(CLAVE_INTENTO, JSON.stringify(intentoEnMemoria)); } catch (e) { /* solo en memoria */ }
  return intentoEnMemoria.clave;
}

function olvidarIntento() {
  intentoEnMemoria = null;
  try { sessionStorage.removeItem(CLAVE_INTENTO); } catch (e) { /* nada */ }
}

function mostrarConfirmacionPedido(resultado) {
  document.getElementById('carrito-vacio').hidden = true;
  document.getElementById('carrito-contenido').hidden = true;
  document.getElementById('pedido-confirmado-texto').textContent =
    'Tu pedido n.º ' + resultado.pedido_id + ' por un total de ' + formatearPrecio(resultado.total) + ' fue registrado correctamente. Guarda tu número de pedido.';
  const panel = document.getElementById('pedido-confirmado');
  panel.hidden = false;
  panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function iniciarFormularioPedido() {
  const form = document.getElementById('form-pedido');
  const estado = document.getElementById('estado-pedido');
  const boton = form.querySelector('button[type="submit"]');
  let enviando = false; // evita envíos repetidos por doble clic

  function avisar(texto) {
    estado.classList.add('estado-error');
    mostrarEstado(estado, texto);
  }

  function explicarError(error) {
    const cuerpo = (error && error.detalle) || {};
    if (error && error.tipo === 'red') return 'No pudimos confirmar tu pedido por un problema de conexión. Inténtalo de nuevo: no se duplicará.';
    if (error && error.tipo === 'config') return 'El registro de pedidos no está disponible en este momento.';
    if (cuerpo.message === 'datos_invalidos' && form.elements[cuerpo.details] && cuerpo.details !== 'notas') {
      mostrarError(form.elements[cuerpo.details], 'Revisa este dato.');
      form.elements[cuerpo.details].focus();
      return 'Revisa los datos marcados e inténtalo de nuevo.';
    }
    if (cuerpo.message === 'datos_invalidos') return 'Hay un problema con los datos del pedido. Revisa el formulario y tu carrito.';
    if (cuerpo.message === 'producto_no_disponible') return 'Uno de los productos de tu carrito ya no está disponible. Revisa tu carrito.';
    if (cuerpo.message === 'sin_existencias') return 'No hay existencias suficientes de "' + (cuerpo.details || 'un producto') + '". Reduce la cantidad e inténtalo de nuevo.';
    return 'No se pudo registrar tu pedido. Inténtalo de nuevo en unos minutos.';
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (enviando) return;
    estado.hidden = true;
    estado.classList.remove('estado-error');
    const valido = validarFormulario(form, [
      { campo: 'nombre', vacio: 'Escribe tu nombre.', validar: v => v.length >= 3 && v.length <= 120, invalido: 'El nombre debe tener entre 3 y 120 caracteres.' },
      { campo: 'telefono', vacio: 'Escribe tu número de teléfono.', validar: esTelefonoValido, invalido: 'Escribe un teléfono válido, de 10 dígitos o más.' },
      { campo: 'correo', vacio: 'Escribe tu correo electrónico.', validar: v => esCorreoValido(v) && v.length <= 254, invalido: 'Escribe un correo válido, por ejemplo nombre@correo.com.' },
      { campo: 'direccion', vacio: 'Escribe la dirección de entrega.', validar: v => v.length >= 8 && v.length <= 500, invalido: 'La dirección debe tener entre 8 y 500 caracteres.' },
      { campo: 'notas', opcional: true, validar: v => v.length <= 1000, invalido: 'Las notas no pueden superar los 1000 caracteres.' }
    ]);
    if (!valido) return;

    enviando = true;
    boton.disabled = true;
    const textoBoton = boton.textContent;
    boton.textContent = 'Registrando pedido…';
    try {
      const productos = await obtenerProductos();
      const items = obtenerCarrito().filter(i => productos.some(p => p.id === i.id)).map(i => ({ producto_id: i.id, cantidad: i.cantidad }));
      if (!items.length) { avisar('Tu carrito está vacío.'); return; }
      const datos = {
        nombre: form.elements.nombre.value.trim(), telefono: form.elements.telefono.value.trim(),
        correo: form.elements.correo.value.trim(), direccion: form.elements.direccion.value.trim(),
        notas: form.elements.notas.value.trim()
      };
      const resultado = await crearPedidoSupabase({ clave: claveDeIntento(datos, items), ...datos, items });
      olvidarIntento();
      vaciarCarrito();
      mostrarConfirmacionPedido(resultado);
    } catch (error) {
      avisar(explicarError(error)); // el carrito y los datos se conservan
    } finally {
      enviando = false;
      boton.disabled = false;
      boton.textContent = textoBoton;
    }
  });
}

function iniciarPaginaCarrito() {
  document.getElementById('carrito-lista').addEventListener('click', e => {
    const sumar = e.target.closest('[data-sumar]');
    const restar = e.target.closest('[data-restar]');
    const eliminar = e.target.closest('[data-eliminar]');
    if (sumar) cambiarCantidad(Number(sumar.dataset.sumar), 1);
    else if (restar) cambiarCantidad(Number(restar.dataset.restar), -1);
    else if (eliminar) eliminarDelCarrito(Number(eliminar.dataset.eliminar));
    else return;
    dibujarCarrito();
  });

  document.getElementById('vaciar-carrito').addEventListener('click', () => {
    if (confirm('¿Quieres vaciar el carrito?')) { vaciarCarrito(); dibujarCarrito(); }
  });

  iniciarFormularioPedido();

  dibujarCarrito();
}

document.addEventListener('DOMContentLoaded', () => {
  actualizarContador();
  if (document.getElementById('carrito-contenido')) iniciarPaginaCarrito();
});
