# Tareas: 058 — El buscador y Mini Cherced al día

**Entrada**: [spec.md](./spec.md) y [plan.md](./plan.md). **Línea**: L17, ola 6, en provisional.

**Arranca cuando**: existe la etiqueta `041-base-ola6`, con las 25 tarjetas del AI Lab y las 6 páginas nuevas
integradas.

**Formato**: `- [ ] T58xx [P] [USn] Descripción — archivos: … — cubre: FR-…`. `[P]` marca una tarea que puede ir en
paralelo, porque toca otros archivos y no depende de otra. `US1` a `US4` son las historias H1 a H4 de la spec.

## Fase 0: enmiendas compartidas, en commits `base(058):`

- [x] T5801 El título y la descripción del recorrido por el código pasan a i18n, con el mismo texto — archivos:
      `content/i18n/{es,en}/ailab.json`, `app/[lang]/ai-lab/codigo/page.tsx` — cubre: FR-5804
- [x] T5802 La A6 arma su evidencia sin las tarjetas ni las páginas nuevas, con Gemini y con su simulador — archivos:
      `lib/ai/match/{catalog,simulator}.ts` — cubre: FR-5819
- [x] T5803 La paleta agrupa las tarjetas en «Proyectos» y deja igual su lista inicial — archivos:
      `components/experience/palette-model.ts` — cubre: FR-5818
- [x] T5804 El simulador de Mini Cherced busca con `simulatorQuery` — archivos:
      `components/ailab/agent/AgentStage.tsx` — cubre: FR-5814
- [x] T5805 (salió al construir) `mostrar_fuente` da el título de la tarjeta y no el de la primera del índice —
      archivos: `lib/ai/agent/tools.ts` — cubre: FR-5813
- [x] T5806 (salió al construir) La prueba de enlaces del asistente local suma las rutas nuevas, y la del catálogo de
      la A6 deja fuera las dos familias — archivos: `tests/unit/l5/assistant.test.ts`, `tests/unit/match/match.test.ts`
      — cubre: FR-5819, FR-5820

## Fase 1: preparación

- [x] T5810 Spec, plan y tareas en provisional — archivos: `specs/058-buscador-al-dia/*.md`
- [x] T5811 Ids, rutas y predicados de los documentos nuevos, sin dependencias de servidor — archivos:
      `lib/search/pages.ts` — cubre: FR-5801, FR-5803, FR-5806

## Fase 2: H2, la búsqueda encuentra las tarjetas y las páginas nuevas (P1)

- [x] T5820 [US2] Pruebas primero: 25 tarjetas y 6 páginas por idioma, ids únicos, textos completos, URLs que existen y
      el ancla igual a la de `LabCard` — archivos: `tests/unit/search/index.test.ts` — cubre: FR-5801 a FR-5806,
      FR-5821
- [x] T5821 [US2] Un documento por tarjeta — archivos: `lib/search/lab.ts` — cubre: FR-5801, FR-5802, FR-5805
- [x] T5822 [US2] Un documento por página nueva con sus textos — archivos: `lib/search/site-pages.ts` — cubre: FR-5803,
      FR-5804
- [x] T5823 [US2] El índice suma las dos familias y `sitePages` — archivos: `lib/search/{build-index,types}.ts` — cubre:
      FR-5801, FR-5803, FR-5807, FR-5820
- [x] T5824 [US2] La A6 conserva su catálogo: mismos ids que antes — archivos: `tests/unit/search/consumers.test.ts` —
      cubre: FR-5819, FR-5820

## Fase 3: H1, Mini Cherced cabe con sus 10 ejemplos (P1)

- [x] T5830 [US1] Pruebas primero: 10 ejemplos en ES y EN para los tres visitantes, margen de 10 tarjetas, la sección de
      experimentos por id y título, las páginas nuevas en el mapa y `buscar_en_el_sitio` con «Cotejo» — archivos:
      `tests/unit/agent/knowledge-budget.test.ts` — cubre: FR-5808 a FR-5813
- [x] T5831 [US1] El mapa aligerado, las páginas nuevas y `LAB_GROWTH_CARDS` — archivos: `lib/ai/agent/knowledge.ts`
      — cubre: FR-5808 a FR-5812

## Fase 4: H4, la demo sin llave muestra el camino (P2)

- [x] T5840 [US4] Pruebas primero: «¿qué es Cotejo?» busca «cotejo» y nombra la A11, «llévame a la pizarra
      multiagente» abre la A14 y una pregunta de relleno busca tal cual — archivos: `tests/unit/agent/simulator-lab.test.ts`
      — cubre: FR-5814, FR-5815, FR-5816
- [x] T5841 [US4] `simulatorQuery` y la respuesta para una tarjeta — archivos: `lib/ai/agent/simulator.ts` — cubre:
      FR-5814, FR-5815, FR-5816

## Fase 5: el MCP público

- [x] T5850 Pruebas primero: `search_portfolio`, `search` y `fetch` con «Cotejo» y «Así se construye», con fuentes que
      existen — archivos: `tests/unit/mcp/tools/search-lab.test.ts` — cubre: FR-5817
- [x] T5851 La descripción de `search_portfolio` nombra los experimentos del AI Lab — archivos:
      `lib/mcp/servers/portafolio/tools/search.ts` — cubre: FR-5817

## Fase 6: H3, la paleta los encuentra (P2)

- [x] T5860 [US3] Pruebas primero: la paleta con el índice real encuentra las cuatro búsquedas en ES y EN, y su lista
      inicial no cambia — archivos: `tests/unit/search/palette.test.ts` — cubre: FR-5818, SC-5805
- [x] T5861 [P] [US3] e2e de la paleta en `desktop-chromium` y `no-js` — archivos: `tests/e2e/buscador.spec.ts` —
      cubre: FR-5818, SC-5809

## Fase final: pulido

- [x] T5870 Correr las pruebas de cada lector del índice y de cada archivo compartido, y ajustar solo las que el cambio
      corrige — cubre: FR-5820
- [x] T5871 Medir el margen, el peso del índice y los documentos de los vectores — cubre: FR-5807, SC-5804
- [x] T5872 Prueba de humo en `next dev` sin llaves: «¿qué es Cotejo?» llega a la tarjeta, con capturas del celular en
      Chromium y WebKit — cubre: SC-5806
- [x] T5873 Nombres prohibidos con el diff en cero
- [x] T5874 Sección «Cómo quedó» en la spec y tareas marcadas — archivos: `specs/058-buscador-al-dia/spec.md`

## Dependencias y orden

- T5801 va primero, sola: no depende de la línea.
- T5811 (solo los predicados, sin cambiar el índice) va antes de T5802 y T5803, que los importan. Así las enmiendas
  `base(058):` salen antes del commit del índice, y cada commit queda en verde: la A6, la paleta, `mostrar_fuente` y la
  prueba del asistente local ya están listas cuando el índice suma las tarjetas.
- T5804 importa `simulatorQuery`, así que su commit sale después de la fase 4.
- Las fases 3 a 6 dependen de la fase 2 y pueden ir en cualquier orden; van en el de la lista.
- La fase final va al cierre.

## Validación final

- [x] `npx vitest run` de las carpetas del plan, `npm run lint` y `npm run typecheck` en verde.
- [x] El e2e de la paleta y el propio en verde en `desktop-chromium` y `no-js`.
- [x] Cero llamadas a modelos reales en pruebas y scripts.
- [x] Nombres prohibidos con el diff en cero.
