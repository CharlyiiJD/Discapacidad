// Por defecto el navegador solo marca casillas y opciones con Espacio: Enter no hace nada o envía el formulario.
// Esta regla global hace que Enter también seleccione, en todas las páginas y diálogos.
function onKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const target = event.target
  if (!(target instanceof HTMLInputElement) || (target.type !== 'checkbox' && target.type !== 'radio')) return
  event.preventDefault() // evita el envío implícito del formulario
  if (!event.repeat) target.click()
}

export function enableEnterSelection() {
  document.addEventListener('keydown', onKeyDown)
}
