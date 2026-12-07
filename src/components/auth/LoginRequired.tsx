export default function LoginRequired({ title, reason }: { title: string; reason: string }) {
  return (
    <section className="portal-access module-panel" aria-labelledby="login-required-title">
      <h2 id="login-required-title">{title}</h2>
      <p className="module-note">{reason}</p>
      <p className="module-help">Ingresa con tu correo institucional @uncp.edu.pe. No hay captchas ni pruebas visuales.</p>
      <div className="module-actions"><a href="#iniciar-sesion" className="module-button" aria-label={`Iniciar sesión para usar ${title}`}>Iniciar sesión</a></div>
    </section>
  )
}
