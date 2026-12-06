/* Cliente mínimo de Supabase (API REST). Solo usa la clave pública de config.js. */
class ErrorSupabase extends Error {
  constructor(tipo, mensaje, estado = 0, detalle = null) {
    super(mensaje);
    this.tipo = tipo;       // 'config' | 'red' | 'http'
    this.estado = estado;   // código HTTP (0 si no hubo respuesta)
    this.detalle = detalle; // cuerpo del error devuelto por Supabase
  }
}

function supabaseConfigurado() {
  return typeof SUPABASE_URL === 'string' && /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(SUPABASE_URL) &&
    typeof SUPABASE_CLAVE_PUBLICA === 'string' && /^(sb_publishable_|eyJ)/.test(SUPABASE_CLAVE_PUBLICA);
}

async function supabaseSolicitar(ruta, { metodo = 'GET', cuerpo, cabeceras = {} } = {}) {
  if (!supabaseConfigurado()) throw new ErrorSupabase('config', 'Supabase no está configurado en js/config.js.');
  const opciones = { method: metodo, headers: { apikey: SUPABASE_CLAVE_PUBLICA, ...cabeceras } };
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) opciones.signal = AbortSignal.timeout(15000); // máx. 15 s
  if (cuerpo !== undefined) {
    opciones.headers['Content-Type'] = 'application/json';
    opciones.body = JSON.stringify(cuerpo);
  }
  let respuesta;
  try { respuesta = await fetch(SUPABASE_URL + '/rest/v1/' + ruta, opciones); }
  catch (e) { throw new ErrorSupabase('red', 'No se pudo conectar con el servidor.'); }
  const texto = await respuesta.text();
  let datos = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch (e) { /* respuesta sin JSON */ }
  if (!respuesta.ok) throw new ErrorSupabase('http', (datos && datos.message) || 'Error del servidor.', respuesta.status, datos);
  return datos;
}

/* Productos activos, con la misma forma que usa el resto del sitio */
async function obtenerProductosSupabase() {
  const columnas = 'id,nombre,categoria,aroma,descripcion,precio,imagen,existencias,destacado';
  const filas = await supabaseSolicitar('productos?select=' + columnas + '&estado=eq.activo&order=id');
  return filas.map(f => ({ ...f, precio: Number(f.precio) }));
}

/* Guarda un mensaje del formulario de contacto (el público solo puede insertar, no leer) */
async function enviarMensajeContacto({ nombre, correo, asunto, mensaje }) {
  await supabaseSolicitar('mensajes_contacto', {
    metodo: 'POST',
    cuerpo: { nombre, correo, asunto, mensaje },
    cabeceras: { Prefer: 'return=minimal' }
  });
}

/* Registra un pedido con la función segura crear_pedido.
   Solo se envían datos del cliente, ids y cantidades: el servidor calcula precios y total. */
async function crearPedidoSupabase({ clave, nombre, telefono, correo, direccion, notas, items }) {
  const resultado = await supabaseSolicitar('rpc/crear_pedido', {
    metodo: 'POST',
    cuerpo: { p_clave: clave, p_nombre: nombre, p_telefono: telefono, p_correo: correo, p_direccion: direccion, p_notas: notas || null, p_items: items }
  });
  if (!resultado || !resultado.pedido_id) throw new ErrorSupabase('http', 'Respuesta inesperada del servidor.', 200, resultado);
  return resultado; // { pedido_id, total, estado, repetido }
}
