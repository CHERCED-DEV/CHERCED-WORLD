# Tareas: 052 — Así se construye

**Entrada**: [spec.md](./spec.md) y [plan.md](./plan.md). **Línea**: L11, ola 4.

**Arranca cuando**: la 052 está en provisional (ola 4, 29 de noviembre de 2026) y la etiqueta `041-base-ola4` existe.

**Formato**: `- [ ] TNNxx [P] [USn] Descripción — archivos: … — cubre: FR-…`. `[P]` marca una tarea que puede ir en
paralelo, porque toca otros archivos y no depende de otra. `US1` a `US5` son las historias H1 a H5 de la spec.

## Fase 0: enmiendas compartidas (commits `base(052):`)

- [x] T5201 Namespace `fabrica` en el cargador de i18n y su firma en el contrato de tipos, con los diccionarios de una clave — archivos: `lib/i18n/config.ts`, `lib/i18n/server.ts`, `tests/contract/signatures.ts`, `content/i18n/{es,en}/fabrica.json` — cubre: FR-5201
- [x] T5202 `/asi-se-construye` en el sitemap — archivos: `app/sitemap.ts` — cubre: FR-5222
- [x] T5203 Script `fabrica:datos` — archivos: `package.json` — cubre: FR-5215
- [x] T5204 Enlace de texto desde el tablero de ingeniería, con su clave y `FABRICA_PATH` — archivos: `components/engineering/EngineeringDashboard.tsx`, `content/i18n/{es,en}/engineering.json`, `lib/fabrica/paths.ts` — cubre: FR-5220
- [x] T5205 Anotar la enmienda y la etiqueta `052-base` en el plan de la 041 (del integrador) — archivos: `specs/041-pruebame-en-vivo/plan.md`

## Fase 1: los datos

- [x] T5210 Pruebas primero: el recolector sobre un repo de prueba con specs, constitución, registro, etiquetas, merges y una spec que rompe a Cotejo — archivos: `tests/unit/fabrica/collector.test.ts` — cubre: FR-5208, FR-5210, FR-5212, FR-5215, FR-5216
- [x] T5211 El recolector: archivos versionados sin `privado/`, specs, constitución, registro de decisiones, pruebas, etiquetas, merges, Cotejo por spec y ejemplos, con limpieza de textos — archivos: `scripts/fabrica-datos.mjs` — cubre: FR-5204, FR-5205, FR-5207, FR-5210, FR-5212, FR-5213, FR-5215, FR-5216
- [x] T5212 Esquema Zod y carga del archivo, con un estado vacío si falta o no cumple — archivos: `lib/fabrica/data.ts`, `tests/unit/fabrica/data.test.ts` — cubre: FR-5215
- [x] T5213 Primer archivo de datos al commit de la línea — archivos: `content/fabrica/datos.json` — cubre: SC-5201, SC-5202

## Fase 2: H1, el flujo en un diagrama (P1)

- [x] T5220 [US1] Los nueve pasos como datos, con su prueba de orden — archivos: `lib/fabrica/flow.ts`, `tests/unit/fabrica/flow.test.ts` — cubre: FR-5202, FR-5203
- [x] T5221 [US1] Diagrama en SVG en serpentina con título y descripción, y la lista de pasos — archivos: `components/fabrica/FlowDiagram.tsx` — cubre: FR-5202, FR-5203, FR-5221
- [x] T5222 [US1] Página, metadatos, imagen para compartir y navegación por secciones — archivos: `app/[lang]/asi-se-construye/page.tsx`, `app/[lang]/asi-se-construye/opengraph-image.tsx`, `components/fabrica/FabricaPage.tsx`, `components/fabrica/Fabrica.module.scss` — cubre: FR-5201, FR-5222
- [x] T5223 [US1] [P] Textos de la interfaz en ES y EN — archivos: `content/i18n/{es,en}/fabrica.json` — cubre: FR-5201
- [x] T5224 [US1] El método: Spec Kit, la constitución con sus principios que bloquean y el registro de decisiones — archivos: `components/fabrica/MethodSection.tsx` — cubre: FR-5204, FR-5205
- [x] T5225 [US1] Las pruebas por niveles y la verificación antes de cada push — archivos: `components/fabrica/TestsSection.tsx` — cubre: FR-5207

## Fase 3: H2, el inventario de specs (P1)

- [x] T5230 [US2] Pruebas primero: las reglas de estado, el título y la ola — archivos: `tests/unit/fabrica/state.test.ts` — cubre: FR-5209
- [x] T5231 [US2] Estado de cada spec con el clasificador de la 045 — archivos: `lib/fabrica/state.ts` — cubre: FR-5208, FR-5209
- [x] T5232 [US2] Enlaces a GitHub con el commit del despliegue — archivos: `lib/fabrica/links.ts` — cubre: FR-5217
- [x] T5233 [US2] Inventario por grupos, con la regla de estado explicada — archivos: `components/fabrica/InventorySection.tsx` — cubre: FR-5208, FR-5209, FR-5221

## Fase 4: H3, las olas en el tiempo (P2)

- [x] T5240 [US3] Pruebas primero: olas por base, eventos por fecha, duración y ola en curso — archivos: `tests/unit/fabrica/waves.test.ts` — cubre: FR-5210, FR-5211
- [x] T5241 [US3] Olas con sus eventos y duraciones — archivos: `lib/fabrica/waves.ts` — cubre: FR-5210, FR-5211
- [x] T5242 [US3] Sección de las olas: el método y la línea de tiempo — archivos: `components/fabrica/WavesSection.tsx` — cubre: FR-5206, FR-5210, FR-5211

## Fase 5: H4, Cotejo sobre las propias specs (P2)

- [x] T5250 [US4] Pruebas primero: totales por severidad y familia, specs sin revisar y ejemplos — archivos: `tests/unit/fabrica/cotejo.test.ts` — cubre: FR-5212, FR-5213, FR-5214
- [x] T5251 [US4] Totales y filas de Cotejo — archivos: `lib/fabrica/cotejo.ts` — cubre: FR-5212, FR-5214
- [x] T5252 [US4] Sección de Cotejo con el encuadre, los totales, los ejemplos y las specs sin revisar — archivos: `components/fabrica/CotejoSection.tsx` — cubre: FR-5212, FR-5213, FR-5214, FR-5221

## Fase 6: H5, seguir explorando (P3)

- [x] T5260 [US5] Enlaces al tablero, a la ruta, al repo de Cotejo y al MCP público — archivos: `components/fabrica/NextSection.tsx` — cubre: FR-5217, FR-5218
- [x] T5261 [US5] [P] Estación de la ruta con sus textos de evidencia y su prueba — archivos: `content/fabrica/station.ts`, `tests/unit/fabrica/station.test.ts` — cubre: FR-5219

## Fase final: pulido

- [x] T5270 Prueba e2e en escritorio, 390×844 y sin JavaScript, con axe — archivos: `tests/e2e/fabrica.spec.ts` — cubre: SC-5204, SC-5205
- [x] T5271 Capturas del celular (390×844, Chromium y WebKit) de la página y del encabezado del tablero — cubre: FR-5221
- [x] T5272 Cotejo sobre esta misma spec y datos regenerados al cierre — archivos: `specs/052-asi-se-construye/spec.md`, `content/fabrica/datos.json` — cubre: FR-5212
- [x] T5273 Sección «Cómo quedó» en la spec — archivos: `specs/052-asi-se-construye/spec.md`

## Dependencias y orden

- La Fase 0 va antes de todo.
- La Fase 1 va antes de las fases 2 a 6, porque todas leen el archivo de datos.
- Las fases 2 y 3 van en orden, porque la página nace en la 2. Las fases 4, 5 y 6 pueden ir en cualquier orden después
  de la 3.
- La fase final va al cierre. Al integrar, el integrador suma la estación, sus textos de evidencia y regenera los datos.

## Validación final

- [x] `npx vitest run tests/unit/fabrica` y las pruebas de lo compartido que se toca, en verde.
- [x] `npm run lint` y `npm run typecheck` en verde.
- [x] `npx playwright test tests/e2e/fabrica.spec.ts` en verde en los tres proyectos.
- [x] Revisión de nombres prohibidos en cero contra `041-base-ola4`.
