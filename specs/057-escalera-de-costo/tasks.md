# Tareas: 057 — Escalera de costo para Despacho

**Entrada**: [spec.md](./spec.md) y [plan.md](./plan.md). **Línea**: L16, ola 5, en provisional.

**Arranca cuando**: existe la etiqueta `041-base-ola5`, con la 049 integrada.

**Formato**: `- [ ] T57xx [P] [USn] Descripción — archivos: … — cubre: FR-…`. `[P]` marca una tarea que puede ir en
paralelo, porque toca otros archivos y no depende de otra. `US1` a `US4` son las historias H1 a H4 de la spec.

## Fase 0: enmiendas compartidas, en commits `base(057):`

- [x] T5701 Ficha de la O1: el primer paso del flujo con la escalera y la tarjeta de decisión «Una escalera de costo por
      pregunta», antes de la de las horas — archivos: `content/ailab/catalog.ts` — cubre: FR-5701, FR-5723
- [x] T5702 Privacidad de la O1: la pregunta propia solo va a un proveedor si hace falta un modelo — archivos:
      `content/i18n/{es,en}/ailab.json` — cubre: FR-5701
- [x] T5703 `TYPICAL_USE.despacho` medido con el prompt real de la escalera — archivos: `lib/ai/models.ts` — cubre:
      FR-5715, FR-5718
- [x] T5704 (salió al construir) La ruta de Despacho le pasa el tope mensual a la escalera en vivo — archivos:
      `app/api/ailab/professions/despacho/route.ts` — cubre: FR-5715, FR-5722
- [x] T5705 (integrador) Decidir la estación de la ruta y su evidencia (P-5708) — archivos:
      `content/ailab/professions/station.ts`, `content/ailab/route/index.ts`. Decidido el 9 de diciembre, en
      provisional: la estación no cambia. La ruta está medida a 10 minutos, y la escalera ya se ve en la ficha de la
      O1. El autor puede pedir el paso «mira el peldaño y el ahorro» al revisar P-5708

## Fase 1: preparación

- [x] T5710 Spec, plan y tareas en provisional — archivos: `specs/057-escalera-de-costo/*.md`
- [x] T5711 Esquema: `quote` en las citas, la escalera en la respuesta, la razón `unverified_quote` y el paso `strong`
      — archivos: `lib/ai/professions/despacho/schema.ts`, `lib/ai/professions/trace.ts` — cubre: FR-5709, FR-5717
- [x] T5712 [P] Textos de la interfaz — archivos: `content/i18n/{es,en}/professions.json` — cubre: FR-5723

## Fase 2: H2, una cita inventada no llega a pantalla (P1)

- [x] T5720 [US2] Pruebas primero: fragmento real, fragmento inventado, frase que nombra una pieza inexistente o
      descartada, y el barato sin cita que sube — archivos: `tests/unit/professions/ladder.test.ts` — cubre: FR-5709,
      FR-5710, FR-5711
- [x] T5721 [US2] Texto citable de cada pieza y verificación de fragmentos — archivos:
      `lib/ai/professions/despacho/quotes.ts` — cubre: FR-5709
- [x] T5722 [US2] La guarda verifica fragmentos y retira frases — archivos: `lib/ai/professions/despacho/guard.ts` —
      cubre: FR-5709, FR-5710

## Fase 3: H1, en qué peldaño se resolvió (P1)

- [x] T5730 [US1] Pruebas primero: cada peldaño con dobles del puerto, la mixta, la contradicción y que los peldaños 1
      y 2 no llaman al puerto — archivos: `tests/unit/professions/ladder.test.ts` — cubre: FR-5701 a FR-5708, FR-5712,
      FR-5713
- [x] T5731 [US1] Recuperación, cobertura, intención y contradicciones — archivos:
      `lib/ai/professions/despacho/retrieve.ts` — cubre: FR-5703, FR-5704, FR-5706, FR-5708, FR-5713
- [x] T5732 [US1] Prompt del material recortado y simulador con fragmentos — archivos:
      `lib/ai/professions/despacho/{prompt,simulator}.ts` — cubre: FR-5708
- [x] T5733 [US1] La escalera y `answerDespacho` — archivos: `lib/ai/professions/despacho/{ladder,ladder-copy,answer}.ts`
      — cubre: FR-5701 a FR-5716
- [x] T5734 [US1] Dos sugeridas más y los pregenerados — archivos:
      `content/ailab/professions/despacho/{suggested.ts,pregenerated.json}` — cubre: FR-5721

## Fase 4: H3, fallar cerrado (P1)

- [x] T5740 [US3] Pruebas primero: sin cita verificada en los dos modelos, tope por pregunta, techo del mes y
      proveedores caídos — archivos: `tests/unit/professions/ladder.test.ts` — cubre: FR-5714, FR-5715, FR-5716
- [x] T5741 [US3] Tope por pregunta, exclusiones y evidencia negativa — archivos:
      `lib/ai/professions/despacho/{ladder,ladder-cost}.ts` — cubre: FR-5714, FR-5716

## Fase 5: H4, cuánto costó y cuánto se ahorró (P2)

- [x] T5750 [US4] Pruebas primero: costo por peldaño, contrafactual, ahorro, simulado como estimado y el contador —
      archivos: `tests/unit/professions/ladder.test.ts` — cubre: FR-5717 a FR-5720
- [x] T5751 [US4] Estimados y contrafactual — archivos: `lib/ai/professions/despacho/ladder-cost.ts` — cubre:
      FR-5718, FR-5719
- [x] T5752 [US4] La escalera en la caja de cristal y el contador de la sesión — archivos:
      `components/ailab/professions/{DespachoLadder,DespachoAgent,ProfessionTrace,ProfessionsStage}.tsx`,
      `components/ailab/professions/Professions.module.scss` — cubre: FR-5717 a FR-5720, FR-5723

## Fase final: pulido

- [x] T5760 Ajustar las pruebas de la 049 a la respuesta nueva (fragmentos y material recortado) — archivos:
      `tests/unit/professions/{despacho-guard,despacho-law,routes,pregenerated,sheet}.test.ts` — cubre: FR-5722
- [x] T5761 Ficha de Despacho y texto de costo en vivo con la escalera — archivos: `content/ailab/professions/sheets.ts`,
      `components/ailab/professions/ProfessionLive.tsx` — cubre: FR-5718
- [x] T5762 [P] e2e en `desktop-chromium`, `mobile-chromium` y `no-js` — archivos: `tests/e2e/professions.spec.ts` —
      cubre: FR-5723
- [x] T5763 Revisión a mano en `next dev` y capturas del celular en Chromium y WebKit — cubre: FR-5723
- [x] T5764 Nombres prohibidos con el diff en cero
- [x] T5765 Sección «Cómo quedó» en la spec y tareas marcadas — archivos: `specs/057-escalera-de-costo/spec.md`

## Dependencias y orden

- La fase 0 va en sus commits `base(057):` antes que el resto. T5703 se mide con el prompt de T5732, así que su commit
  sale después de escribir el prompt y antes del commit de la escalera.
- La fase 1 va antes de las fases 2 a 5.
- Las fases 2 a 5 comparten `ladder.test.ts` y la escalera, así que van en orden.
- La fase final va al cierre. El integrador decide la estación de la ruta (P-5708).

## Validación final

- [x] `npx vitest run tests/unit/professions tests/unit/x0 tests/unit/p7 tests/unit/agent`, `npm run lint` y
      `npm run typecheck` en verde.
- [x] `npx playwright test tests/e2e/professions.spec.ts` en verde en los tres proyectos.
- [x] Cero llamadas a modelos reales en pruebas y scripts.
- [x] Nombres prohibidos con el diff en cero.
