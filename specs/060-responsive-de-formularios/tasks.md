# Tareas: 060 — Formularios que aguantan el celular

**Entrada**: [spec.md](./spec.md) y [plan.md](./plan.md). **Línea**: 060, en provisional.

**Arranca cuando**: `dev` y `main` están en `23a9b6b`.

**Formato**: `- [ ] T60xx [P] [USn] Descripción — archivos: … — cubre: FR-…`. `[P]` marca una tarea que puede ir en
paralelo, porque toca otros archivos y no depende de otra. `US1` a `US4` son las historias H1 a H4 de la spec.

## Fase 1: preparación

- [ ] T6001 Spec, plan, tareas y lista para el celular en provisional — archivos:
      `specs/060-responsive-de-formularios/*.md` — cubre: FR-6014

## Fase 2: auditoría

- [ ] T6010 Scripts de auditoría fuera del repo: medición en el DOM, las 25 tarjetas abiertas, el segundo estado de cada
      tarjeta y las demás pantallas — cubre: FR-6001, FR-6015
- [ ] T6011 [US1] Auditoría del AI Lab en Chromium y WebKit, seis tamaños — cubre: FR-6001
- [ ] T6012 [US2] Auditoría de contacto, comentarios, «Mi cuenta», la paleta, el asistente, el panel y las demás
      pantallas con campos — cubre: FR-6001
- [ ] T6013 Búsqueda en el código de alturas en `vh` donde hace falta `dvh` o `svh` — cubre: FR-6009
- [ ] T6014 Defectos en la spec, con su causa y su captura de antes — archivos: `spec.md`, `capturas/` — cubre: FR-6002

## Fase 3: arreglos

- [ ] T6020 Capturas de escritorio de las pantallas que se van a tocar, antes de tocarlas — cubre: FR-6010
- [ ] T6021 [US1] Los arreglos del AI Lab, tarjeta por tarjeta — archivos: `components/ailab/**/*.module.scss`, sus
      TSX — cubre: FR-6003 a FR-6008
- [ ] T6022 [US2] Los arreglos de las demás pantallas — archivos: los `*.module.scss` y TSX de cada una — cubre:
      FR-6003 a FR-6008
- [ ] T6023 [US3] Atributos de teclado donde ayudan — archivos: los TSX de los campos — cubre: FR-6008
- [ ] T6024 `/es` y las páginas tocadas compilan en `next dev --webpack` — cubre: FR-6012
- [ ] T6025 [US4] Capturas de escritorio de después, comparadas píxel a píxel — cubre: FR-6010
- [ ] T6026 Auditoría de después, con los mismos scripts — cubre: FR-6002, SC-6001 a SC-6003

## Fase 4: pruebas y cierre

- [ ] T6030 [US1] [US2] E2e móvil de los formularios arreglados — archivos:
      `tests/e2e/responsive-formularios.spec.ts`, `playwright.config.ts` — cubre: FR-6013
- [ ] T6031 El e2e pasa en `mobile-chromium` y `mobile-webkit`, y las unitarias de los componentes tocados — cubre:
      SC-6005
- [ ] T6032 «Cómo quedó» en la spec, con lo que no se pudo reproducir sin un teléfono — archivos: `spec.md`
- [ ] T6033 `node scripts/check-private-names.mjs --base origin/dev` limpio

## Lo que queda para el autor

- [ ] T6040 La lista de 10 minutos en su iPhone y en un Android de gama media — archivos: `lista-celular.md`
- [ ] T6041 Confirmar, cambiar o tumbar las preguntas P-6001 a P-6008
