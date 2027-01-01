# 🧠 Memoria del proyecto (bitácora entre conversaciones)

> Cada sesión de Claude añade ARRIBA una entrada corta al terminar un trabajo.
> Las sesiones nuevas LEEN este archivo antes de empezar (skill `memoria-sesiones`).

## 2027-01-01 — Mando LG: poner una película por voz en Netflix
- Qué se hizo: «accede a Netflix y ponme X» abre el título directo, sin escribir. El código sale de Wikidata (P1874) + Wikipedia en español (`src/voice/titles.js`); enlace de webOS aprendido de Laksh-star/lgtv-mcp (MIT). Si Netflix se queda en los perfiles, pulsa OK una vez (30 s, solo si no hay vídeo).
- Decisión: Prime Video descartado (2 de 10 títulos con código y uno equivocado): solo se abre la app.
- Ojo: Wikidata limita las consultas muy seguidas; `test/catalogo.mjs` va a 15 s por título.
- Pendiente / siguiente paso: probarlo en la tele LG real.

## 2027-01-01 — Mando LG: pantalla "Mis apps" (inicio limpio)
- Qué se hizo: nueva pantalla de inicio en el mando, estilo Apple TV, con SOLO las apps que Jaime elige (lista 'favoritos' ordenada). Modo editar: marcar con estrella y ordenar con flechas; el resto queda fuera. Es ahora la pantalla base al conectar (antes 'home', que pasa a ser "Más"). Lógica de orden en src/misapps-order.js con test. Todo en el móvil, sin root.
- Por qué: Jaime quería la tele "menos saturada"; en webOS eso necesita root, así que se le dio el menú limpio en el móvil (su mando).
- Pendiente / siguiente paso: que lo pruebe en el móvil y elija sus apps; sigue sin probar en tele real.

## 2027-01-01 — Mando LG con voz en español
- Qué se hizo: app Android en `mando-lg/` basada en tr33k/smart-lg-remote (MIT): voz en español, pantallas traducidas, temporizador de apagado. APK por GitHub Actions (release `mando-lg-apk`). Rama `mando-lg`.
- Después: búsqueda en YouTube, manos libres («tele, …»), rutinas, favoritos y llave de firma en la caché de Actions (caduca tras 7 días sin compilar).
- Pendiente / siguiente paso: probar en la tele LG real y apuntar las frases que fallen.
- Datos a confirmar: modelo de la tele.

## 2026-07-19 — Vídeo demo en la portada de Incuba tu Negocio
- Qué se hizo: vídeo demo del producto (32s, MP4 1080p): la app peluqueria-aurora navegada de verdad (Playwright) dentro de un móvil flotante, narrador es-ES (Piper davefx via sherpa-onnx), música y efectos generados con numpy, rótulos y subtítulos (Remotion). Integrado en la PORTADA de apps/incuba-tu-negocio.html (tras el subtítulo, antes de la incubadora). Verificador: ✅ APTO.
- Archivos tocados: apps/incuba-tu-negocio.html, apps/incuba-demo.mp4 (nuevo), apps/incuba-demo-poster.jpg (nuevo). Fuentes del vídeo en scratchpad de la sesión (video-incuba/).
- Pendiente / siguiente paso: mejorar el vídeo cuando el usuario pase clave de ElevenLabs (voz pro) y/o clip Pexels "hand holding phone green screen" (manos reales) — la plantilla Remotion se reutiliza. Fusionar PR #27. Posible máquina de vídeos personalizados de captación (esperando 3 negocios de prueba).
- Datos a confirmar: al usuario los vídeos animados no le convencían para la web; el demo con producto real sí lo aprobó y pidió colocarlo arriba del todo.

## 2026-07-18 — Instalación del pack de skills
- Qué se hizo: instaladas 35 skills en `.claude/skills/`: método de trabajo y verificación (Superpowers, 14), diseño web (frontend-design, theme-factory, canvas-design, webapp-testing), vídeo (Remotion x4 + mediabunny), redes sociales (6 de blacktwist), seguridad (4 de Trail of Bits) y 2 propias (captacion-leads, memoria-sesiones).
- Archivos tocados: `.claude/skills/**`, `docs/MEMORIA.md` (nuevo), `CLAUDE.md` (sección de memoria).
- Pendiente / siguiente paso: el usuario debe activar en claude.ai los plugins Postiz (publicar en redes), Canva y Zapier; y la "Memoria" oficial en Ajustes de claude.ai. Dijo que recordará una skill que vio por ahí — preguntarle cuál.
- Datos a confirmar: ninguno.
