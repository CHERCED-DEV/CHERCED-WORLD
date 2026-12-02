# Tareas: 054 — Visor seguro del HTML que genera la IA

**Entrada**: [spec.md](./spec.md) y [plan.md](./plan.md). **Línea**: L14, ola 4, en provisional.

**Arranca cuando**: existe la etiqueta `041-base-ola4c`.

**Formato**: `- [ ] T54xx [P] [USn] Descripción — archivos: … — cubre: FR-…`. `[P]` marca una tarea que puede ir en
paralelo, porque toca otros archivos y no depende de otra. `US1` a `US5` son las historias H1 a H5 de la spec.

## Fase 0: enmiendas compartidas (commits `base(054):`)

- [ ] T5401 La ficha de la A8 en el catálogo: el tercer paso del recorrido con el borrador y el visor, la decisión «El
      saneador y el sandbox se suman», `text` en las entradas, la privacidad de lo pegado y el resumen — archivos:
      `content/ailab/catalog.ts`, `content/i18n/{es,en}/ailab.json` — cubre: FR-5413, FR-5416
- [ ] T5402 El bloque sin JavaScript de la A8 en la ranura de la 049, y las pruebas que fijaban «solo la O1» —
      archivos: `components/ailab/shell/LabPage.tsx`, `tests/unit/x0/shell.test.ts`, `tests/e2e/professions.spec.ts`
      — cubre: FR-5415
- [x] T5403 Revisar si hace falta un namespace de i18n: no, `visor.json` se importa directo — cubre: FR-5417
- [ ] T5404 (integrador) Registrar `visorStation` en la ruta y su texto de evidencia `route.evidence.visor-attack` —
      archivos: `content/ailab/route/index.ts`, `content/i18n/{es,en}/route.json`

## Fase 1: preparación, las funciones puras (bloquea todo lo demás)

- [ ] T5410 Pruebas primero: escape, entidades, esquemas de URL y CSS (comentarios, `@import`, `url()`, `image-set()`,
      escapes, `expression()` y reglas `@`) — archivos: `tests/unit/visor/escape.test.ts`,
      `tests/unit/visor/css.test.ts` — cubre: FR-5402, FR-5405, FR-5406
- [ ] T5411 Escape, entidades y esquemas de URL — archivos: `lib/ailab/visor/escape.ts`,
      `lib/ailab/visor/entities.ts`, `lib/ailab/visor/url.ts` — cubre: FR-5402, FR-5406
- [ ] T5412 Saneador de CSS — archivos: `lib/ailab/visor/css.ts` — cubre: FR-5405, FR-5406
- [ ] T5413 Pruebas primero del saneador de HTML: cada tipo de lo quitado, la lista permitida, la reescritura de
      etiquetas mal anidadas, los enlaces que no navegan y 50 KB en 100 ms o menos — archivos:
      `tests/unit/visor/sanitize.test.ts` — cubre: FR-5404, FR-5405, FR-5409, SC-5407
- [ ] T5414 Saneador de HTML — archivos: `lib/ailab/visor/sanitize.ts` — cubre: FR-5404, FR-5405
- [ ] T5415 Documento del visor: CSP, `sandbox`, tope y peso — archivos: `lib/ailab/visor/document.ts`,
      `tests/unit/visor/document.test.ts` — cubre: FR-5407, FR-5408, FR-5412
- [ ] T5416 [P] Textos del visor en ES y EN — archivos: `content/i18n/{es,en}/visor.json`,
      `components/ailab/visor/copy.ts` — cubre: FR-5417

## Fase 2: H1, ver el borrador HTML del árbol (P1)

- [ ] T5420 [US1] Pruebas primero: una caja por nodo en su lugar, la leyenda, los huecos, el escape de props
      maliciosas y el borrador de ejemplo que pasa por el saneador sin perder nada — archivos:
      `tests/unit/visor/draft.test.ts` — cubre: FR-5401, FR-5402, SC-5406
- [ ] T5421 [US1] Del árbol al borrador — archivos: `lib/ailab/visor/draft.ts` — cubre: FR-5401, FR-5402, FR-5403
- [ ] T5422 [US1] El visor (`iframe` con `sandbox` vacío y `srcdoc`) y sus comprobaciones en vivo — archivos:
      `components/ailab/visor/VisorFrame.tsx`, `components/ailab/visor/VisorChecks.tsx`,
      `components/ailab/visor/Visor.module.scss` — cubre: FR-5407, FR-5408
- [ ] T5423 [US1] El borrador debajo del resultado de la A8, con su descarga `.html` — archivos:
      `components/ailab/visor/DraftPanel.tsx`, `components/ailab/shot/ShotStage.tsx` — cubre: FR-5403, FR-5414,
      FR-5416

## Fase 3: H2, ver que el visor aguanta (P1)

- [ ] T5430 [US2] Los siete ataques, con qué intenta cada uno y lo que el saneador debe quitar, y sus pruebas — archivos:
      `content/ailab/visor/attacks.ts`, `tests/unit/visor/attacks.test.ts` — cubre: FR-5411, FR-5418, SC-5401
- [ ] T5431 [US2] La galería: elegir el ataque, su código, lo quitado y el visor — archivos:
      `components/ailab/visor/VisorGallery.tsx`, `components/ailab/visor/VisorLab.tsx` — cubre: FR-5411

## Fase 4: H3, pegar tu propio HTML (P2)

- [ ] T5440 [US3] Pegar hasta 50 KB, con contador, error de tope y descarga del saneado; sin red ni almacenamiento —
      archivos: `components/ailab/visor/VisorPaste.tsx` — cubre: FR-5412, FR-5413, FR-5414

## Fase 5: H4, la caja de cristal del visor (P2)

- [ ] T5450 [US4] Lo quitado por motivo, los permisos que no tiene el visor, la CSP explicada, el peso y «se suman» —
      archivos: `components/ailab/visor/VisorGlass.tsx`, `tests/unit/visor/components.test.ts` — cubre: FR-5410

## Fase 6: H5, sin JavaScript (P3)

- [ ] T5460 [US5] El bloque del servidor: explicación, borrador de ejemplo saneado en el visor y la galería saneada —
      archivos: `components/ailab/visor/VisorNoscript.tsx`, `tests/unit/visor/components.test.ts` — cubre: FR-5415
- [ ] T5461 [US5] Conectar el bloque en la ranura (T5402, commit `base(054):`) — cubre: FR-5415

## Fase final: pulido

- [ ] T5470 [P] Estación «Rómpelo con HTML» con su texto de evidencia, y su prueba — archivos:
      `content/ailab/visor/station.ts`, `tests/unit/visor/station.test.ts` — cubre: P-5407
- [ ] T5471 e2e: la galería en el navegador (sin diálogos, sin red desde el visor y el título igual), los ataques sin
      saneador, el borrador y su descarga, el pegado y su tope, y la tarjeta sin JavaScript — archivos:
      `tests/e2e/visor.spec.ts` — cubre: FR-5418, SC-5402 a SC-5405, SC-5408, SC-5409
- [ ] T5472 Capturas del celular a 390×844 en Chromium y WebKit — cubre: SC-5409
- [ ] T5473 Sección «Cómo quedó» en la spec y tareas marcadas — archivos: `specs/054-visor-seguro-de-html/spec.md`

## Dependencias y orden

- La fase 0 de la ficha (T5401) va primero. T5402 va cuando exista `VisorNoscript` (T5460), en su propio commit
  `base(054):`.
- La fase 1 bloquea todo: las demás fases usan el saneador y el documento del visor.
- La fase 2 va antes de la 3, porque la galería reusa el visor y sus comprobaciones.
- Las fases 3, 4 y 5 comparten `VisorLab`, así que van en orden.
- El e2e (T5471) va al final, cuando todo está en pantalla.

## Validación final

- [ ] `npx vitest run tests/unit/visor tests/unit/x0 tests/unit/p7 tests/unit/agent` en verde.
- [ ] `npm run lint` y `npm run typecheck` en verde.
- [ ] `tests/e2e/visor.spec.ts` en verde en `desktop-chromium`, `mobile-chromium` y `no-js`, y el de profesiones por la
      enmienda.
- [ ] Cero llamadas a modelos o a la red en pruebas y scripts.
- [ ] Nombres prohibidos con el diff en cero.
