# Tareas: 059 — El AI Lab rápido con 25 tarjetas

**Entrada**: [spec.md](./spec.md) y [plan.md](./plan.md). **Línea**: L18, ola 6, en provisional.

**Arranca cuando**: existe la etiqueta `041-base-ola6`.

**Formato**: `- [ ] T59xx [P] [USn] Descripción — archivos: … — cubre: FR-…`. `[P]` marca una tarea que puede ir en
paralelo, porque toca otros archivos y no depende de otra. `US1` a `US4` son las historias H1 a H4 de la spec.

## Fase 0: enmiendas compartidas, en un commit `base(059):`

- [x] T5901 Las constantes y `downloadDetail` del registro de eventos, en un módulo sin `zod`; `events.ts` las
      reexporta y `event-client.ts` las importa de ahí — archivos: `lib/ai/lab/event-rules.ts`,
      `lib/ai/lab/events.ts`, `lib/ai/lab/event-client.ts` — cubre: FR-5909

## Fase 1: la línea base

- [x] T5910 Build de producción de `041-base-ola6` y `next start` en el puerto 3158 — cubre: FR-5901
- [x] T5911 Script de medición y línea base en los dos perfiles, con trazas para entender el costo por cuadro — archivos:
      `specs/059-ai-lab-rapido/medir.mjs` — cubre: FR-5901, FR-5902, FR-5913
- [x] T5912 El e2e pesado con los procesos por defecto contra la línea base — cubre: FR-5912
- [x] T5913 Spec, plan y tareas en provisional — archivos: `specs/059-ai-lab-rapido/*.md`

## Fase 2: H1, tocar «Probar» en el celular responde antes (P1)

- [x] T5920 [US1] Pruebas primero: el activador espera las fuentes y dos cuadros, quita y vuelve a poner el atributo
      si cambia el ancho, ignora el alto y limpia al desmontar; la regla de CSS solo vive por debajo de `lg`, con el
      atributo y sin la tarjeta abierta — archivos: `tests/unit/x0/lazy.test.ts` — cubre: FR-5903 a FR-5907
- [x] T5921 [US1] El activador y su componente — archivos: `components/ailab/shell/lazy.ts`,
      `components/ailab/shell/LabLazy.tsx`, `components/ailab/shell/LabPage.tsx` — cubre: FR-5904, FR-5905
- [x] T5922 [US1] La regla de `content-visibility` y `contain-intrinsic-size` — archivos:
      `components/ailab/shell/LabCard.module.scss` — cubre: FR-5903, FR-5906, FR-5907, FR-5908

## Fase 3: H3, la página baja menos JavaScript (P2)

- [x] T5930 [US3] [P] Pruebas primero: el grafo de imports estáticos del shell no llega a `zod` ni al código de una
      demo — archivos: `tests/unit/x0/bundle.test.ts` — cubre: FR-5909, FR-5910
- [x] T5931 [US3] `LabTry` importa `downloadDetail` del módulo sin `zod` — archivos:
      `components/ailab/shell/LabTry.tsx` — cubre: FR-5909

## Fase 4: H2 y H4, la página se ve igual y el e2e pasa (P1 y P2)

- [x] T5940 [US2] e2e: en el celular, las tarjetas cerradas dejan de pintar lo lejano sin moverse de lugar; en escritorio
      y sin JavaScript, nada cambia; una demo baja su código al abrirla — archivos: `tests/e2e/x0/ai-lab.spec.ts` —
      cubre: FR-5903, FR-5906 a FR-5908, FR-5910
- [x] T5941 [US2] Build de después, capturas de los dos builds y comparación píxel a píxel, también en WebKit — cubre:
      FR-5911
- [x] T5942 [US4] El e2e pesado con los procesos por defecto y, si hace falta, los ajustes justos — archivos:
      `tests/e2e/x0/ai-lab.spec.ts` — cubre: FR-5912

## Fase final: medir otra vez y cerrar

- [x] T5950 Medición alternada de los dos builds, con la tabla de antes y después — archivos:
      `specs/059-ai-lab-rapido/{medir.mjs,medicion.json}` — cubre: FR-5901, FR-5902, SC-5901 a SC-5904
- [x] T5951 Revisión a mano en el celular, en Chromium y WebKit — cubre: FR-5911 (con recortes lado a lado, la
      geometría de las cajas y sondas de scroll en Chromium y WebKit de Playwright; el teléfono real queda para el
      autor)
- [x] T5952 Nombres prohibidos con el diff en cero
- [x] T5953 «Cómo quedó» en la spec y tareas marcadas — archivos: `specs/059-ai-lab-rapido/spec.md`
- [x] T5954 Apagar `next start`, revisar que el puerto 3158 quede libre y borrar los builds temporales

## Dependencias y orden

- La fase 0 va en su commit `base(059):` antes que el resto, porque T5931 la usa.
- La fase 1 va antes que todo: la línea base se mide sobre `041-base-ola6`.
- Las fases 2 y 3 tocan archivos distintos y pueden ir en paralelo.
- La fase 4 necesita las fases 2 y 3, y el build de después.
- La fase final va al cierre.

## Validación final

- [x] `npx vitest run tests/unit/x0`, `npm run lint` y `npm run typecheck` en verde.
- [x] `npx playwright test tests/e2e/x0/ai-lab.spec.ts` en verde con los procesos por defecto, en los tres proyectos.
- [x] Capturas de antes y después idénticas, o cada diferencia explicada.
- [x] Cero llamadas a modelos reales ni descargas de modelos en pruebas, scripts y mediciones.
- [x] Nombres prohibidos con el diff en cero.
