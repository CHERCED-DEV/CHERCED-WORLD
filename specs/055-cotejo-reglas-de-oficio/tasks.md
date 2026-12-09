# Tareas: 055 — Cotejo 0.3.0, reglas de oficio para specs

**Entrada**: [spec.md](./spec.md) y [plan.md](./plan.md). **Línea**: L13, ola 4, en provisional.

**Arranca cuando**: existe la etiqueta `041-base-ola4` y el repo de Cotejo está en la 0.2.0, sin cambios locales.

**Formato**: `- [ ] T55xx [P] [USn] Descripción — archivos: … — cubre: FR-…`. `[P]` marca una tarea que puede ir en
paralelo, porque toca otros archivos y no depende de otra. `US1` a `US4` son las historias H1 a H4 de la spec. Las
rutas sin prefijo son del repo de Cotejo.

## Fase 0: enmiendas compartidas

- [x] T5501 Revisar si la línea toca archivos compartidos del sitio: no toca ninguno, así que no hay commits
      `base(055):` — cubre: FR-5516
- [x] T5502 (integrador) Pasar el sitio a la 0.3.0: URL de los tarballs y lock, `PINNED` de la prueba de contrato y
      lo que anote «Cómo quedó» sobre la verdad y los textos de la A11 — archivos: `package.json`,
      `package-lock.json`, `tests/unit/cotejo/**`, `content/ailab/cotejo/**` — cubre: FR-5516

## Fase 1: preparación

- [x] T5510 Spec, plan y tareas en provisional — archivos: `specs/055-cotejo-reglas-de-oficio/*.md` (sitio)
- [x] T5511 Modelo del documento: tablas con su encabezado, bloques de código con su marca y el origen de cada unidad
      — archivos: `packages/core/src/ingest.ts` — cubre: FR-5501
- [x] T5512 Listas nuevas del diccionario y variables por idioma en los mensajes — archivos:
      `packages/core/src/{types,rules-data,findings}.ts`, `packages/core/src/rules/context.ts` — cubre: FR-5510

## Fase 2: H1, el detalle de implementación vuelve al plan (P1)

- [x] T5520 [US1] Pruebas primero: ruta con línea, enlace con ancla de línea, tabla de archivos, bloque de shell y
      comando en línea, en ES y EN; hora, versión, JSON, ruta sin línea, sección de cierre y documento sin perfil no
      marcan — archivos: `packages/core/test/rules/craft.test.ts` — cubre: FR-5501, FR-5502, FR-5512
- [x] T5521 [US1] Regla `structure.implementation-detail` como datos — archivos:
      `rules/cotejo/structure.implementation-detail.yml`, `rules/dictionaries/{es,en}.yml` — cubre: FR-5501,
      FR-5510
- [x] T5522 [US1] Detector — archivos: `packages/core/src/rules/craft.ts`, `packages/core/src/rules/index.ts` —
      cubre: FR-5501, FR-5502

## Fase 3: H2, «No incluye» nunca falta ni queda vacío (P1)

- [x] T5530 [US2] Pruebas primero: falta, vacía y relleno en `cherced`, relleno en `breve`, sin dobles en `breve`,
      nada en `speckit` y nada con contenido real, en ES y EN — archivos: `packages/core/test/rules/craft.test.ts` —
      cubre: FR-5503, FR-5504, FR-5505, FR-5512
- [x] T5531 [US2] Regla `structure.excludes-required` y `outOfScope` fuera de las recomendadas de `cherced` — archivos:
      `rules/cotejo/structure.excludes-required.yml`, `rules/cotejo/structure.missing-section.yml` — cubre: FR-5503,
      FR-5505
- [x] T5532 [US2] Detector y precedencias con `structure.empty-excludes` y `structure.empty-section` — archivos:
      `packages/core/src/rules/craft.ts`, `packages/core/src/rules/structure.ts` — cubre: FR-5505

## Fase 4: H3, un criterio, una comprobación (P2)

- [x] T5540 [US3] Pruebas primero: dos metas, dos resultados, dos acciones, criterio con subpuntos; carga con meta,
      enumeración, sujeto compuesto, paréntesis, rango y escenario con dos resultados no marcan; el parámetro los
      enciende, en ES y EN — archivos: `packages/core/test/rules/craft.test.ts` — cubre: FR-5506 a FR-5509, FR-5512
- [x] T5541 [US3] Regla `structure.compound-criterion` y su vocabulario — archivos:
      `rules/cotejo/structure.compound-criterion.yml`, `rules/dictionaries/{es,en}.yml` — cubre: FR-5506, FR-5510
- [x] T5542 [US3] Detector — archivos: `packages/core/src/rules/craft.ts` — cubre: FR-5506 a FR-5509

## Fase 5: H4, la 0.3.0 sin ruido nuevo (P2)

- [x] T5550 [US4] Correr el núcleo nuevo, en solo lectura, sobre las dos muestras de la A11 y sobre todas las specs del
      portafolio; ajustar la regla que haga ruido — archivos: script en el scratchpad — cubre: FR-5516
- [x] T5551 [US4] Versión 0.3.0 en todos los paquetes, el lock y `CORE_VERSION`; conjunto de reglas 1.1.0 — archivos:
      `package.json`, `package-lock.json`, `packages/*/package.json`, `action/package.json`,
      `packages/core/src/version.ts`, `rules/cotejo.yml` — cubre: FR-5513
- [x] T5552 [US4] README en ES y EN: reglas nuevas y «Cambios» de la 0.3.0 — archivos: `README.md`, `README.en.md` —
      cubre: FR-5514
- [x] T5553 [US4] Medición con las tres semillas — archivos: `bench/results/**` — cubre: FR-5515
- [ ] T5554 (sesión principal) Repetir el bench en una máquina quieta antes de etiquetar la 0.3.0: la corrida de la
      línea se hizo con la CPU al 100 % por otras sesiones — archivos: `bench/results/**`, `README.md`,
      `README.en.md` — cubre: SC-5502. Sigue abierta el 9 de diciembre: otras sesiones del autor tenían la máquina
      ocupada

## Fase final: pulido

- [x] T5560 Tipos, lint, pruebas y chequeo del Worker en Cotejo — cubre: SC-5508
- [x] T5561 Nombres prohibidos con el diff en cero en el sitio
- [x] T5562 Sección «Cómo quedó» en la spec y tareas marcadas — archivos: `specs/055-cotejo-reglas-de-oficio/spec.md`

## Dependencias y orden

- La fase 1 va antes de todo. T5511 y T5512 tocan archivos distintos y pueden ir en paralelo.
- Las fases 2, 3 y 4 comparten `craft.ts`, así que van en orden.
- La fase 5 va después de las tres reglas: la medición de ruido puede devolver ajustes a las fases 2 a 4.
- T5502 es del integrador, después del push y el release que hace la sesión principal.

## Validación final

- [x] `npm run typecheck`, `npm run lint`, `npm test` y `npm run check:worker` en verde en Cotejo, con Node 22.
- [x] `npm run bench` con las tres semillas y las métricas por detector iguales a las de la 0.2.0.
- [x] Cero llamadas a modelos o a la red en pruebas y scripts.
- [x] Nombres prohibidos con el diff en cero.
