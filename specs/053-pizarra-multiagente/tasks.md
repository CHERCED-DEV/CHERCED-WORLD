# Tareas: 053 — Pizarra multiagente con concurrencia optimista

**Entrada**: [spec.md](./spec.md) y [plan.md](./plan.md). **Línea**: L12, ola 4.

**Arranca cuando**: la spec está en provisional (29 de noviembre de 2026), desde la etiqueta `041-base-ola4b`. No
depende de otra línea.

**Formato**: `- [ ] TNNxx [P] [USn] Descripción — archivos: … — cubre: FR-…`. `[P]` marca una tarea que puede ir en
paralelo, porque toca otros archivos y no depende de otra. `US1` a `US6` son las historias H1 a H6 de la spec.

## Fase 0: enmiendas compartidas (commits `base(053):`, para el integrador)

- [x] T5301 Sumar `A14` al final de `LAB_EXPERIMENT_IDS` — archivos: `content/types.ts` — cubre: FR-5344
- [x] T5302 Entrada `A14` del catálogo y sus textos `ailab.a14.*` en ES y EN, con el resumen en menos de 80 caracteres — archivos: `content/ailab/catalog.ts`, `content/i18n/{es,en}/ailab.json` — cubre: FR-5344, FR-5347
- [x] T5303 Namespace `pizarra` con su JSON de arranque — archivos: `lib/i18n/config.ts`, `lib/i18n/server.ts`, `tests/contract/signatures.ts`, `content/i18n/{es,en}/pizarra.json` — cubre: FR-5344
- [x] T5304 Pruebas x0 de 24 a 25 tarjetas, 13 en el navegador, y el orden del e2e del AI Lab — archivos: `tests/unit/x0/catalog.test.ts`, `tests/unit/x0/shell.test.ts`, `tests/e2e/x0/ai-lab.spec.ts` — cubre: FR-5344
- [x] T5305 Registro de la demo `A14`, su bloque sin JavaScript y su fragmento de código, cuando exista el componente — archivos: `components/ailab/shell/demos/l12-pizarra.ts`, `components/ailab/shell/demos/index.ts`, `components/ailab/shell/LabPage.tsx`, `content/ailab/catalog.ts`, `tests/unit/x0/shell.test.ts` — cubre: FR-5343
- [ ] T5306 Etiqueta, nota en el plan de la 041, estación en el registro de la ruta y su texto de evidencia (del integrador) — archivos: `specs/041-pruebame-en-vivo/plan.md`, `content/ailab/route/index.ts`, `content/i18n/{es,en}/route.json` — cubre: FR-5348

## Fase 1: preparación

- [x] T5310 Escenario inventado: cuatro tarjetas, aportes en ES y EN, guiones de los tres agentes y rangos de tiempo — archivos: `content/ailab/pizarra/scenario.ts` — cubre: FR-5301, FR-5303, FR-5304, FR-5344
- [x] T5311 [P] Tipos, constantes y validación del cuerpo de una tarjeta — archivos: `lib/ailab/pizarra/model.ts` — cubre: FR-5301, FR-5302, FR-5314
- [x] T5312 [P] Textos de la interfaz — archivos: `content/i18n/{es,en}/pizarra.json` — cubre: FR-5344

## Fase 2: la API y su contrato (H1 y H2, P1)

- [x] T5320 [US2] Pruebas primero: cada código (200, 201, 400, 404, 405, 409, 412 y 428) con su cuerpo exacto, en los dos modos, más los `ETag` fuertes y débiles — archivos: `tests/unit/pizarra/api.test.ts`, `tests/unit/pizarra/etag.test.ts` — cubre: FR-5309 a FR-5325
- [x] T5321 [US2] Formato y lectura de `ETag`, `If-Match` e `If-None-Match` con comparación fuerte — archivos: `lib/ailab/pizarra/etag.ts` — cubre: FR-5317, FR-5324
- [x] T5322 [US2] API pura sobre el almacén, en los dos modos — archivos: `lib/ailab/pizarra/api.ts` — cubre: FR-5309 a FR-5326

## Fase 3: los agentes y la corrida (H1, H2 y H4)

- [x] T5330 [US1] Pruebas primero: intenciones, mezcla, cesión y máximo de reintentos — archivos: `tests/unit/pizarra/agents.test.ts` — cubre: FR-5305 a FR-5308
- [x] T5331 [US4] Pruebas primero: el generador de números con semilla y la determinación de la corrida en 200 semillas — archivos: `tests/unit/pizarra/random.test.ts`, `tests/unit/pizarra/engine.test.ts` — cubre: FR-5327 a FR-5329
- [x] T5332 [US1] Pruebas primero: escrituras perdidas sin versiones y cero pérdidas con versiones en 200 semillas, y la historia de la semilla por defecto — archivos: `tests/unit/pizarra/engine.test.ts` — cubre: FR-5330, FR-5331
- [x] T5333 [US4] Generador de números con semilla, uno por agente — archivos: `lib/ailab/pizarra/random.ts` — cubre: FR-5327, FR-5328
- [x] T5334 [US2] Intenciones (crear, aportar y aprobar), mezcla, cesión y programas de los agentes — archivos: `lib/ailab/pizarra/agents.ts` — cubre: FR-5304 a FR-5308
- [x] T5335 [US1] Planificador de eventos con tiempo simulado, estado por paso, aportes borrados y contadores — archivos: `lib/ailab/pizarra/engine.ts` — cubre: FR-5327 a FR-5331, FR-5336
- [x] T5336 [US4] Semilla por defecto, acotado de la semilla y resumen de una corrida — archivos: `lib/ailab/pizarra/run.ts` — cubre: FR-5329, FR-5339, FR-5340

## Fase 4: la tarjeta y la caja de cristal (H1 a H4)

- [x] T5340 [US3] Pruebas primero: la tarjeta renderiza la pizarra, los contadores, la tabla lado a lado y la caja de cristal en el paso pedido — archivos: `tests/unit/pizarra/stage.test.ts` — cubre: FR-5332 a FR-5341
- [x] T5341 [US3] La pizarra con estado, versión, aportes y pérdidas — archivos: `components/ailab/pizarra/Board.tsx` — cubre: FR-5335
- [x] T5342 [US3] La caja de cristal con una línea por evento — archivos: `components/ailab/pizarra/Timeline.tsx` — cubre: FR-5337, FR-5338, FR-5345
- [x] T5343 [P] [US1] Los contadores y la tabla lado a lado — archivos: `components/ailab/pizarra/Counters.tsx`, `components/ailab/pizarra/Compare.tsx` — cubre: FR-5336, FR-5339
- [x] T5344 [US4] El contenedor: modo, semilla, reproducir, pausar, paso, reiniciar, agentes y frase final — archivos: `components/ailab/pizarra/PizarraStage.tsx`, `components/ailab/pizarra/copy.ts` — cubre: FR-5332 a FR-5334, FR-5340, FR-5341, FR-5347
- [x] T5345 [US3] Estilos con los tokens del AI Lab, una columna en el celular y movimiento reducido — archivos: `components/ailab/pizarra/Pizarra.module.scss` — cubre: FR-5345, FR-5346

## Fase 5: llevarse el patrón y sin JavaScript (H5 y H6)

- [x] T5350 [US5] El bloque «Para pegar» en ES y EN, con botón de copiar — archivos: `content/ailab/pizarra/paste.ts`, `components/ailab/pizarra/Paste.tsx` — cubre: FR-5342
- [x] T5351 [US6] Pruebas primero del bloque sin JavaScript — archivos: `tests/unit/pizarra/noscript.test.ts` — cubre: FR-5343
- [x] T5352 [US6] Bloque sin JavaScript con la explicación y la corrida estática de los dos modos — archivos: `components/ailab/pizarra/PizarraNoscript.tsx` — cubre: FR-5343

## Fase final: pulido

- [x] T5360 [P] Estación «Tres agentes, una pizarra: el 409 a la vista» con su texto de evidencia y su prueba — archivos: `content/ailab/pizarra/station.ts`, `tests/unit/pizarra/station.test.ts` — cubre: FR-5348
- [x] T5361 [P] Prueba e2e en escritorio, 390×844 y sin JavaScript, sin pedidos de red — archivos: `tests/e2e/pizarra.spec.ts` — cubre: FR-5345 a FR-5347
- [x] T5362 Mini Cherced: correr `tests/unit/agent` y anotar cuánto pasa la instrucción del tope, sin subir `KNOWLEDGE_MAX_CHARS` — cubre: FR-5344
- [x] T5363 Capturas del celular (390×844 en Chromium y WebKit) en el scratchpad de la línea — cubre: FR-5346
- [x] T5364 Sección «Cómo quedó» en la spec y tareas marcadas — archivos: `specs/053-pizarra-multiagente/spec.md`, `specs/053-pizarra-multiagente/tasks.md`

## Dependencias y orden

- La fase 0 va antes del código, salvo T5305, que va cuando existe el componente, y T5306, que es del integrador.
- La fase 1 va antes de las demás.
- La fase 2 va antes de la 3, porque los agentes hablan con la API.
- La fase 4 depende de la 3. La fase 5 depende de la 3 y puede ir en paralelo con la 4.
- La fase final va al cierre. **Orden de integración:** los dos commits `base(053):`, después el resto de la línea, y
  al final T5306.

## Validación final

- [x] `npx vitest run tests/unit/pizarra tests/unit/x0 tests/unit/p7 tests/unit/agent tests/unit/professions` en verde.
- [x] `npm run lint` y `npm run typecheck` en verde.
- [x] `npx playwright test tests/e2e/pizarra.spec.ts` en `desktop-chromium`, `mobile-chromium` y `no-js`, y el e2e del AI Lab.
- [x] Búsqueda de nombres prohibidos en el diff contra `041-base-ola4b`, en cero (SC-4104).
