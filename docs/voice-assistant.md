# Asistente local UNCP Accesible

## Modo actual

Las instrucciones habladas se interpretan dentro del navegador mediante reglas en español. No hay ventana de chat ni entrada de texto del asistente. No se utiliza OpenAI, Gemini, la función remota `voice-assistant` ni Redis. No hay cargos de una API de IA por estas instrucciones. Supabase continúa siendo necesario para autenticación y datos académicos.

No es un modelo conversacional general: reconoce las acciones del catálogo local. Si no reconoce una frase, pide reformularla. Si aparecen varias secciones, pregunta cuál abrir primero; no ejecuta varias acciones inesperadamente.

## Uso

El botón circular de micrófono, abajo a la derecha, inicia directamente la escucha sin abrir una ventana. Crece y cambia de color mientras escucha. **Alt + Shift + V** activa o detiene el asistente; **Alt + Shift + L** sigue siendo exclusivo del panel del lector integrado. El mismo botón detiene la escucha, una consulta o una respuesta en curso. Escape también detiene el asistente activo y no cierra el formulario en ese caso.

Se escucha una instrucción por activación, con un máximo de quince segundos. Para la siguiente instrucción o responder una pregunta, vuelve a pulsar el botón o el atajo. No hay escucha permanente ni se reactiva el micrófono automáticamente. La primera activación habilita las respuestas habladas si no has elegido silenciarlas. Para NVDA, di «Silencia las respuestas» o «Desactiva la voz»; se conservan los anuncios accesibles. Di «Activa las respuestas habladas» para volver a oír al asistente.

Ejemplos:

- «Abre el modal de iniciar sesión», «Quiero ingresar» o «Abre el login».
- «Quiero registrarme», «Deseo crear una cuenta» o «Soy nuevo y necesito inscribirme».
- «Abre biblioteca», «Abre servicios», «Llévame a ayuda», «Abre contacto» o «Ve al inicio».
- «Abre trámites», «Quiero solicitar una constancia de estudios» o «Necesito una constancia».
- «Abre el teclado braille», «Atajos de teclado» o «Criterios WCAG» llevan a esas secciones.
- «Abre el panel de accesibilidad», «Alto contraste», «Modo oscuro» o «Tamaño de letra» abren el panel, donde se cambia el ajuste; «Cierra el panel de accesibilidad» lo cierra.
- «Abre matrícula», «Abre mis cursos», «Abre mis notas», «Abre mi horario» o «Abre mis créditos».
- «Lee mis cursos», «Consulta mis notas», «¿Cuál es mi horario?» o «Estado de mi matrícula».
- «¿Dónde puedo consultar mis notas?» ofrece abrir la sección; «Sí» acepta y «No» cancela.
- «Inscríbeme» pregunta si deseas crear una cuenta o matricular cursos.
- «Regresa» vuelve a una ruta anterior de esta aplicación.
- «Cierra el modal de registro», «Quiero que cierres la sección donde hago mi registro» o «Quiero salir del registro» cierran el formulario y restauran la página y el foco. No cierran un formulario diferente del solicitado.
- «Cierra el modal de inicio de sesión» o «Cierra el login» cierran solo ese formulario.
- «Cierra sesión», «Desconéctame», «Quiero cerrar mi sesión» o «Salir del portal» cierran la sesión real usando la autenticación existente. Si falla, se anuncia el error y no se afirma que se cerró.
- «Apaga el micrófono», «Desactiva el micro», «Deja de escuchar» o «Detente» paran el asistente; para activarlo otra vez usa el botón o el atajo, ya que apagado no puede escuchar órdenes.
- «Deja de hablar» detiene la respuesta; «Silencia las respuestas» deshabilita las respuestas siguientes.
- «Lee esta sección» lee el contenido disponible, sin leer valores de contraseñas.
- «Siguiente campo» y «Campo anterior» desplazan el foco dentro del formulario. El atajo de micrófono conserva el campo enfocado.
- «Cuántos créditos tengo» suma los créditos reales de los cursos matriculados.
- «¿Dónde estoy?» describe la sección actual.
- «Explica los campos y errores» describe el formulario disponible sin leer sus valores.
- En registro: «Llévame al campo contraseña» solo enfoca el campo protegido.
- En registro: «Pon mi nombre: Persona de prueba» propone completar un campo; vuelve a activar el micrófono y di «Confirmar dato» o «No». Ninguna opción envía el formulario.
- En login: «Mi correo es persona arroba ejemplo punto com» propone un correo; tampoco envía el formulario.

## Privacidad y seguridad

Solo el contexto pendiente de una pregunta, las rutas anteriores y el estado de la instrucción se mantienen en memoria. No hay historial visible ni grabaciones guardadas por la aplicación. No se envía a un modelo de IA ni se guarda en localStorage. No dictar contraseñas, tokens ni códigos; los campos protegidos solo admiten escritura manual.

Los cursos, notas y horarios se consultan mediante los servicios existentes, verificando la sesión real y filtrando por el ID del estudiante. Las políticas RLS permanecen intactas. El asistente no edita notas, confirma matrículas, envía formularios, ejecuta JavaScript/SQL ni accede a otro estudiante. Todas las acciones se validan contra el catálogo permitido antes de ejecutarse.

El micrófono requiere un navegador compatible, HTTPS o localhost y permiso del usuario. El reconocimiento del navegador puede usar un servicio externo y necesitar Internet; interpretación local no significa que la transcripción sea completamente offline. Las consultas académicas también requieren conexión. Si el navegador no admite voz o el permiso se rechaza, se anuncia el error y permanecen disponibles la navegación y los controles normales con teclado/lector de pantalla.

La escucha se detiene al recibir una transcripción, cancelar o a los 15 segundos; no hay escucha permanente. El lector integrado suspende sus anuncios mientras el asistente escucha o habla y conserva su estado de activación. El botón se coloca en el modal de autenticación mientras está abierto para que siga siendo accesible mediante Tab y no quede fuera del diálogo modal.

## Arquitectura

- `src/lib/local-assistant.ts`: intérprete de comandos, alias, negaciones, preguntas y contexto de sí/no.
- `src/hooks/useVoiceAssistant.ts`: conversación y ejecución cancelable.
- `src/lib/assistant-actions.ts`: navegación, foco y consultas académicas existentes.
- `src/hooks/useAssistantVoice.ts`: reconocimiento y síntesis de voz independientes.
- `src/components/accessibility/VoiceAssistant.tsx`: micrófono flotante, atajo y anuncios accesibles, sin chat.
- `supabase/functions/_shared/assistant-contract.ts`: catálogo y validación de acciones compartidos, sin llamadas de red.

La integración antigua (`assistant-api.ts` y la Edge Function) se conserva sin estar conectada al asistente actual. Si la función sigue desplegada, su endpoint remoto existe independientemente de React. Puedes desactivarla y revocar sus credenciales desde los servicios correspondientes si no vas a reutilizarla. No se borraron funciones remotas, secretos, tablas ni permisos automáticamente.

## Pruebas

```powershell
npm.cmd run build
node --experimental-strip-types scripts/check-local-assistant.mjs
npm.cmd run dev -- --host 127.0.0.1 --port 5176 --strictPort
node scripts/check-assistant.mjs
```

La prueba unitaria ejecuta el intérprete real. Playwright está preparado para comprobar el micrófono directo, atajo, confirmación hablada, cierre de formularios, cierre de sesión exitoso/fallido, foco, teclado, axe y ausencia de solicitudes de IA en escritorio y móvil; solo simula transcripción, síntesis, autenticación y datos académicos. Que exista una prueba no significa que se haya ejecutado: consultar el resultado de la ejecución actual. Probar manualmente el micrófono real y NVDA: Tab/Shift+Tab, Enter/Espacio, Escape, anuncios y campos protegidos. Las pruebas automáticas no certifican WCAG 2.2 AA ni sustituyen las pruebas con tecnologías de asistencia reales.
