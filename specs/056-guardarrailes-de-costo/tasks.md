# Tareas: 056 — Guardarraíles de costo de LLM

**Entrada**: [spec.md](./spec.md) y [plan.md](./plan.md). **Línea**: L15, ola 5, en provisional.

**Arranca cuando**: existe la etiqueta `041-base-ola5` y no existe el repo `costo-llm`.

**Formato**: `- [ ] T56xx [P] [USn] Descripción — archivos: … — cubre: FR-…`. `[P]` marca una tarea que puede ir en
paralelo, porque toca otros archivos y no depende de otra. `US1` a `US5` son las historias H1 a H5 de la spec. Las
rutas sin prefijo son del repo nuevo; las del sitio dicen «(sitio)».

## Fase 0: enmiendas compartidas

- [x] T5601 Revisar si la línea modifica archivos compartidos del sitio: no modifica ninguno, así que no hay commits
      `base(056):`. `.costo-llm.yml` es nuevo y de la línea
- [ ] T5602 (integrador) Workflow de `costo-llm` en el sitio, cuando existan el repo público y su release — archivos:
      `.github/workflows/**` (sitio) — cubre: FR-5655, P-5602

## Fase 1: preparación

- [x] T5610 Spec, plan y tareas en provisional — archivos: `specs/056-guardarrailes-de-costo/*.md` (sitio)
- [x] T5611 Repo nuevo con identidad local, licencia MIT, `.gitignore`, `package.json` con versiones exactas,
      TypeScript, ESLint y Vitest — archivos: `package.json`, `tsconfig*.json`, `eslint.config.js`,
      `vitest.config.ts`, `LICENSE`, `.gitignore` — cubre: FR-5645, FR-5648, FR-5649
- [x] T5612 [P] Dinero en pico-USD, SHA-256 propio y JSON canónico, con pruebas — archivos:
      `src/core/{money,sha256,canonical}.ts`, `test/core/{money,sha256}.test.ts` — cubre: FR-5625, FR-5638
- [x] T5613 [P] YAML acotado con líneas, con pruebas — archivos: `src/core/yaml.ts`, `test/core/yaml.test.ts` —
      cubre: FR-5602
- [x] T5614 [P] Lector estático de literales, con pruebas — archivos: `src/core/literal.ts`,
      `test/core/literal.test.ts` — cubre: FR-5613, FR-5614, FR-5618
- [x] T5615 [P] Contador `aprox-1`, con pruebas — archivos: `src/core/tokens.ts`, `test/core/tokens.test.ts` —
      cubre: FR-5617

## Fase 2: H1 y H4, el presupuesto y la foto (P1 y P2)

- [x] T5620 [US4] Pruebas primero: cada clase de presupuesto inválido con su línea, rutas fuera del repo y
      referencias que no existen — archivos: `test/core/budget.test.ts` — cubre: FR-5610, FR-5611
- [x] T5621 [US4] Validación del presupuesto — archivos: `src/core/budget.ts`, `src/core/types.ts` — cubre: FR-5601
      a FR-5611
- [x] T5622 [US1] Pruebas primero: consumos con modalidades, contexto largo, llamadas y `also`; evals con corridas
      simuladas; volumen por día y por mes — archivos: `test/core/snapshot.test.ts` — cubre: FR-5612, FR-5615,
      FR-5616, FR-5622 a FR-5624
- [x] T5623 [US1] La foto de un lado — archivos: `src/core/{usage,evals,snapshot}.ts` — cubre: FR-5612 a FR-5616,
      FR-5622 a FR-5624

## Fase 3: H2 y H3, el veredicto y los prompts (P1)

- [x] T5630 [US2] Pruebas primero: los cuatro estados de techo y de meta, filtros por proveedor, línea y
      funcionalidad, modelo sin precio nuevo y viejo, en los dos modos — archivos: `test/core/compare.test.ts` —
      cubre: FR-5627 a FR-5631, FR-5635
- [x] T5631 [US3] Pruebas primero: delta de prompt por llamadas, prompt cubierto por el consumo declarado, prompt
      ilegible — archivos: `test/core/compare.test.ts` — cubre: FR-5619, FR-5620
- [x] T5632 [US2] [US3] Comparación, topes, prompts y hallazgos — archivos: `src/core/compare.ts` — cubre: FR-5619,
      FR-5620, FR-5626 a FR-5634
- [x] T5633 [US4] Presupuesto que cambia y vigencia de precios — archivos: `src/core/compare.ts` — cubre: FR-5632 a
      FR-5634

## Fase 4: H5, el reporte, la CLI y la Action (P2)

- [x] T5640 [US5] Reporte JSON, hash y veredicto — archivos: `src/core/{report,index}.ts` — cubre: FR-5636 a
      FR-5639
- [x] T5641 [US1] Resumen en Markdown y anotaciones, en ES y EN — archivos:
      `src/core/{markdown,annotations,messages,format}.ts` — cubre: FR-5640 a FR-5642
- [x] T5642 [US5] CLI con lector de disco y de git — archivos: `src/{cli,bin}.ts`, `src/io/**` — cubre: FR-5621,
      FR-5635
- [x] T5643 [US1] Action sin `@actions/core` — archivos: `src/{action,action-main}.ts`, `action.yml` — cubre:
      FR-5643, FR-5646
- [x] T5644 [US5] Pruebas de CLI y Action con dobles, integración con git y reproducibilidad entre procesos, carpetas
      y finales de línea — archivos: `test/{cli,action,repro,git}.test.ts` — cubre: SC-5601 a SC-5604
- [x] T5645 Build versionado y su prueba — archivos: `dist/**`, `test/dist.test.ts`

## Fase 5: el sitio y la documentación

- [x] T5650 Presupuesto de ejemplo del sitio — archivos: `.costo-llm.yml` (sitio) — cubre: FR-5650 a FR-5652
- [x] T5651 Prueba que amarra el presupuesto a precios, libro y topes diarios — archivos:
      `tests/unit/costo/budget-file.test.ts` (sitio) — cubre: FR-5653
- [x] T5652 Reporte de la CLI sobre el sitio y comparación con `typicalCostUsd` — archivos:
      `specs/056-guardarrailes-de-costo/reporte-sitio.json` (sitio) — cubre: FR-5654, SC-5605 a SC-5607
- [x] T5653 [P] README en ES y EN con «Cómo se usa» y un presupuesto de ejemplo ficticio — archivos: `README.md`,
      `README.en.md`, `examples/**` — cubre: FR-5647

## Fase final: pulido

- [x] T5660 Tipos, lint, pruebas y build en el repo nuevo — cubre: SC-5608 a SC-5611
- [x] T5661 Escaneo del historial del repo nuevo — cubre: SC-5612
- [x] T5662 Nombres prohibidos con el diff en cero en el sitio
- [x] T5663 Sección «Cómo quedó» en la spec y tareas marcadas — archivos: `specs/056-guardarrailes-de-costo/spec.md`

## Dependencias y orden

- La fase 1 va antes de todo. T5612 a T5615 tocan archivos distintos y pueden ir en paralelo.
- La fase 2 va antes de la 3: la comparación usa la foto.
- La fase 4 va después de la 3. T5645 va al final de la fase, con el código quieto.
- La fase 5 necesita la CLI construida. T5653 puede ir en paralelo con T5650 a T5652.
- T5602 es del integrador, después de P-5601 y del release.

## Validación final

- [x] `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` en verde en el repo nuevo, con Node 22.
- [x] `tests/unit/costo`, `tests/unit/engineering/specs.test.ts` y `tests/unit/mcp/sources.test.ts`, lint y tipos
      en verde en el sitio.
- [x] Cero llamadas a modelos o a la red en pruebas y scripts.
- [x] Historial del repo nuevo limpio y nombres prohibidos con el diff en cero.
