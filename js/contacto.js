/* Formulario de contacto: valida y guarda el mensaje en Supabase */
function mensajeDeErrorContacto(error) {
  if (error && error.tipo === 'red') return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
  if (error && error.tipo === 'config') return 'El envío de mensajes no está disponible en este momento.';
  return 'No se pudo enviar tu mensaje. Inténtalo de nuevo en unos minutos.';
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('form-contacto');
  if (!form) return;
  const estado = document.getElementById('estado-contacto');
  const boton = form.querySelector('button[type="submit"]');
  let enviando = false; // evita envíos repetidos por doble clic

  function avisar(texto, esError) {
    estado.classList.toggle('estado-error', esError);
    mostrarEstado(estado, texto);
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (enviando) return;
    estado.hidden = true;
    const valido = validarFormulario(form, [
      { campo: 'nombre', vacio: 'Escribe tu nombre.', validar: v => v.length >= 3 && v.length <= 120, invalido: 'El nombre debe tener entre 3 y 120 caracteres.' },
      { campo: 'correo', vacio: 'Escribe tu correo electrónico.', validar: v => esCorreoValido(v) && v.length <= 254, invalido: 'Escribe un correo válido, por ejemplo nombre@correo.com.' },
      { campo: 'asunto', vacio: 'Escribe el asunto.', validar: v => v.length >= 3 && v.length <= 150, invalido: 'El asunto debe tener entre 3 y 150 caracteres.' },
      { campo: 'mensaje', vacio: 'Escribe tu mensaje.', validar: v => v.length >= 10 && v.length <= 2000, invalido: 'El mensaje debe tener entre 10 y 2000 caracteres.' }
    ]);
    if (!valido) return;

    enviando = true;
    boton.disabled = true;
    const textoBoton = boton.textContent;
    boton.textContent = 'Enviando…';
    try {
      await enviarMensajeContacto({
        nombre: form.elements.nombre.value.trim(),
        correo: form.elements.correo.value.trim(),
        asunto: form.elements.asunto.value.trim(),
        mensaje: form.elements.mensaje.value.trim()
      });
      form.reset();
      avisar('Tu mensaje fue enviado correctamente. ¡Gracias por escribirnos!', false);
    } catch (error) {
      avisar(mensajeDeErrorContacto(error), true); // los campos se conservan para reintentar
    } finally {
      enviando = false;
      boton.disabled = false;
      boton.textContent = textoBoton;
    }
  });
});
