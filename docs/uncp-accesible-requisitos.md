# UNCP Accesible: trazabilidad de requisitos (Capítulo VII)

Indica dónde está implementado cada requisito del informe en la web y cómo se verifica.
Prueba automatizada: `npm run dev` y luego `node scripts/check-modules.mjs` (Edge + axe-core con etiquetas WCAG 2.2 AA, a 1440 px y 390 px).

## Puesta en marcha

1. En Supabase → SQL Editor, ejecuta `supabase/modulos-uncp-accesible.sql`. El script es idempotente y crea las tablas, las políticas RLS y el canal en tiempo real de alertas.
2. El personal que publica comunicados, atiende reportes y revisa constancias necesita el rol `master` en `roles_usuario`. Los docentes necesitan el rol `docente`.
3. Mientras no se ejecute el script, cada módulo muestra un aviso claro en lugar de fallar.

## Módulos y requisitos funcionales

| Requisito | Implementación | Verificación |
|---|---|---|
| **RF-01 Comunicados en texto** | `#comunicados`: cada comunicado es un `<article>` con título (h3), `<time>`, oficina y cuerpo completo en párrafos; nunca como imagen. | Lectura completa con NVDA, TalkBack y VoiceOver. La prueba comprueba la estructura y que axe no reporte errores. |
| **RF-02 OCR con aprobación humana** | Panel de gestión (rol master): una imagen se convierte en borrador con Tesseract (español). Para publicarla hay que marcar «Revisé y corregí…». La base de datos rechaza publicar sin `aprobado_por` ni `aprobado_en`. | Restricción `comunicado_publicado_aprobado` en el SQL. La prueba verifica que se registra quién aprobó. |
| **RF-03 Alertas de phishing como notificación** | `PhishingAlerts`: banner `role="alert"` en todas las páginas, notificación del sistema (opcional, la activa el usuario) y avisos en tiempo real por Supabase Realtime. | La prueba verifica el banner y que se puede descartar con el teclado. |
| **RF-04 Orientación en el campus** | `#orientacion`: ruta más corta (Dijkstra), opción para evitar escaleras, guía paso a paso por voz (`speechSynthesis`) y vibración (`navigator.vibrate`), con avisos de escaleras, desniveles, cruces y obras. La guía con GPS en tiempo real corresponde a la app móvil. | La prueba verifica que la ruta sin escaleras no incluye escalinatas y que hay guía por voz y navegación por pasos. |
| **RF-05 Reporte de barreras** | `#barreras`: dictado por voz (Web Speech API), ubicación GPS automática y categoría, que define la oficina responsable. El personal filtra por oficina, cambia el estado y exporta un CSV para la **OMAPED** con los reportes de vía pública. | La prueba verifica que se envían ubicación y oficina, y que existe la exportación para la OMAPED. |
| **RF-06 Ajustes razonables** | `#ajustes`: registro único. Se crea una notificación por cada curso matriculado con su docente, y una constancia (código `AR-AAAA-XXXXXXXX`) descargable e imprimible para la **Defensoría Universitaria**. El docente confirma la lectura. | La prueba verifica que el consentimiento es obligatorio, que el docente es notificado y que no recibe el detalle personal. |

## Consigna del curso (Grupo 1: ceguera total), app web

Prueba automatizada: `node scripts/check-tramite.mjs` (axe WCAG 2.2 AA a 1440 px y 320 px, tema claro, oscuro y de alto contraste).

| Requisito | Implementación |
|---|---|
| Trámite en 3 pasos | `#tramites` (`src/pages/tramites/Tramites.tsx`): datos → detalles → resumen y confirmación. Resumen de errores (`role="alert"`) con enlaces a cada campo, `aria-invalid`, foco al título de cada paso y éxito anunciado con `aria-live`. |
| Panel de accesibilidad (Alt + A) | `src/components/accessibility/AccessibilityPanel.tsx`: tamaño de letra (100–200 %), alto contraste, modo oscuro, reducir animaciones (respeta `prefers-reduced-motion`) y leer la página en voz alta. Se guarda en `localStorage` con try/catch (`src/lib/display-settings.ts`); temas en `src/display-themes.css`. |
| Teclado Braille virtual | `src/components/accessibility/BrailleKeyboard.tsx` y `src/lib/braille.ts`: 6 puntos con F D S J K L (signografía española, mayúscula 4-6, número 3-4-5-6) y botones táctiles. Disponible en «Nombres y apellidos» y «Motivo» del trámite. |
| Página de accesibilidad | `#accesibilidad`: tablas de criterios WCAG 2.2 aplicados y de atajos de teclado. |

## Requisitos no funcionales

| Requisito | Implementación |
|---|---|
| **RNF-01 WCAG 2.2 AA / R. 001-2025-PCM/SGTD** | Criterios de la tabla siguiente. Sin violaciones en axe con `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` y `wcag22aa`. |
| **RNF-02 Uso sin ver la pantalla** | Todo es operable con el teclado. La prueba recorre con Tab cada página y comprueba que el foco no quede tapado ni fuera de la pantalla. Errores con foco dirigido y regiones `status` y `alert`. |
| **RNF-03 Correo institucional, sin captcha** | El registro exige `@uncp.edu.pe` (`src/lib/institutional-email.ts`). No hay captchas ni pruebas cognitivas (3.3.8). Se puede pegar en los campos y usar el gestor de contraseñas. |
| **RNF-04 Voz en menos de 1 s** | Síntesis local del navegador, sin red. Se mide el tiempo entre la pulsación y el inicio del audio y se muestra en pantalla (`data-voice-latency`). La prueba con la voz simulada obtiene unos 30 ms; la latencia real depende del dispositivo. |
| **RNF-05 Ley 29733** | RLS en todas las tablas. Consentimiento expreso con finalidad, destinatarios y derechos. Los docentes ven solo la lista de ajustes, nunca el detalle. El titular puede retirar su solicitud. El detalle se marca como `data-speech-sensitive` para que el lector integrado no lo lea en voz alta. No se guarda nada sensible en `localStorage`. |

## Criterios WCAG obligatorios (Capítulo V)

| Criterio | Cómo se cumple |
|---|---|
| 1.1.1 | Todas las imágenes tienen un `alt` descriptivo y los íconos decorativos llevan `aria-hidden`. |
| 1.3.1 / 2.4.6 | Un solo h1 por página; h2 por sección y h3 por elemento. Listas `<ul>`/`<ol>` y tablas con `<caption>` y `scope`. Grupos de opciones en `<fieldset>` con `<legend>`. |
| 2.1.1 | Solo controles nativos (`button`, `a`, `select`, `input`), sin trampas de foco y con foco visible de 3 px. |
| 2.4.1 | Enlace «Saltar al contenido principal» como primer elemento enfocable. |
| 2.4.4 / 4.1.2 | Nombres únicos y descriptivos. Los enlaces de carreras dicen «Conocer Enfermería» en vez de «Conocer más». |
| 3.1.1 | `<html lang="es">`. |
| 2.4.11 | `scroll-padding` inferior, botón de lectura movido a la esquina y espacio al final del pie de página para que «Volver arriba» no quede debajo del asistente de voz. Lo verifica el recorrido de teclado de la prueba. |
| 2.2.2 | El carrusel no avanza solo, así que no hay movimiento automático que pausar. Tiene botones «Imagen anterior» e «Imagen siguiente» en español. Si se activa el avance automático, habrá que añadir el botón de pausa. |
| Contraste 4,5:1 | Paleta verde con la misma luminancia que la anterior; axe (`color-contrast`) sin errores. Bordes de controles ≥ 3:1 (`#6b7886`). |

## Límites conocidos

- Las notificaciones a docentes se muestran dentro de la plataforma. Para enviarlas por correo hace falta una Edge Function con un proveedor SMTP.
- Los docentes se identifican por el nombre en `horarios.docente`, que no está vinculado a una cuenta. Por eso la bandeja del docente muestra todas las notificaciones y cada fila indica el docente destinatario.
- Las rutas del campus (`src/lib/campus-routes.ts`) son referenciales y deben validarse con la Oficina de Infraestructura.
- El OCR descarga el modelo de español (unos 2 MB) la primera vez que se usa.
