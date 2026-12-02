# Plan de implementación: 057 — Escalera de costo para Despacho

**Línea**: L16, ola 5 | **Fecha**: 2 de diciembre de 2026 | **Spec**: [spec.md](./spec.md) | **Base**:
[049](../049-plugins-por-profesion/plan.md) | **Estado**: provisional

## Resumen

`answerDespacho` deja de ser una sola llamada con todo el material y pasa a ser una escalera:
1. **Reglas:** `classifyByRules` de la 049, ids que no existen y cobertura de términos en el caso.
2. **Búsqueda:** `searchSegments` de la 049 (la búsqueda BM25 de `buscar_en_el_caso`) y una respuesta literal armada con
   el texto de la pieza.
3. **Barato:** `classifyQuestion` de la 049 y una redacción con las piezas recuperadas y un fragmento por cita.
4. **Fuerte:** la misma redacción con la tarea `strong`, con `prefer`, `exclude` y `estimate` del puerto.
5. **Falla cerrada:** una respuesta armada en el servidor con la evidencia negativa.

La guarda de la 049 (`guardDespacho`) suma la verificación de fragmentos y el retiro de frases que se apoyan en piezas
que no existen o cuya cita se descartó. La respuesta trae la escalera (`ladder`), que pinta la caja de cristal, y un
contador de la sesión suma el ahorro en el cliente.

## Contexto técnico

- **Lenguaje:** TypeScript estricto.
- **Dependencias:** ninguna nueva.
  - `zod` para el esquema de la escalera.
  - El puerto de la 043 (`generateJson`, `assertMonthlyBudget`, `costUsd`, `estimateTokens`, `modelFor`,
    `jsonSchemaOf`), sin cambiarlo.
  - La búsqueda de la 049 (`createSearcher` de `lib/search/searcher.ts`, que usa MiniSearch con BM25).
- **Almacenamiento:** ninguno nuevo. El contador vive en el estado de React de la tarjeta.
- **Pruebas:**
  - Vitest con dobles del puerto (`testPort` y `fakeAdapter` de `tests/unit/providers/support.ts`) y el simulador.
  - El e2e de profesiones en `desktop-chromium`, `mobile-chromium` y `no-js`.
  - Sin llamadas reales: los dobles cortan `fetch`.
- **Plataforma:** la ruta de la 049, con `maxDuration` de 60 s. En el peor caso la escalera hace tres llamadas
  (clasificar, barato y fuerte) en serie.
- **Metas de rendimiento:** los peldaños 1 y 2 responden en milisegundos, sin red. Las sugeridas siguen siendo
  instantáneas porque están pregeneradas.

## Verificación de la constitución

| Principio | Cómo se cumple |
|---|---|
| **I. Evolución, no reemplazo** | La O1 crece: la respuesta, la caja de cristal y las sugeridas de la 049 siguen; la escalera se suma encima. Sin tarjeta nueva y sin tocar la A4 |
| II. Glass sobre movimiento | Reusa los estilos de la O1 (`Professions.module.scss`) y sus tokens; sin animaciones nuevas |
| **III. Seguridad real** | Las guardas viven en el servidor: verificación de fragmentos, retiro de frases, la guarda de la 049 y la clasificación de derecho antes de que redacte un modelo. La pregunta y el material viajan delimitados como datos. La ruta conserva origen, largo, consentimiento, cuenta y límites |
| IV. Contenido como datos | Las sugeridas y sus pregenerados son contenido versionado y bilingüe. El contador no usa almacenamiento del navegador. Sin JavaScript, la tarjeta dice qué hace la escalera con sus decisiones |
| V. Rendimiento y accesibilidad | Sin descargas nuevas. La escalera es una lista ordenada con su estado en texto; teclado, lector de pantalla, ES y EN |
| VI. Calidad verificable | Pruebas por peldaño con dobles del puerto, la cita inventada que se rechaza, la falla cerrada, el ahorro y el e2e en tres proyectos |
| **VII. Propiedad exclusiva** | Solo toca las rutas de la L16. Las enmiendas compartidas van en commits `base(057):` aparte |
| **VIII. Simplicidad operativa** | Sin dependencias, variables, colecciones ni servicios nuevos. Una sola búsqueda (la de la 049), un solo puerto (el de la 043) |

No hay violaciones que justificar.

## Rutas propias de la línea

| Ruta | Qué va |
|---|---|
| `lib/ai/professions/despacho/ladder.ts` | La escalera: orden de peldaños, decisión de subir, tope por pregunta y armado de la respuesta |
| `lib/ai/professions/despacho/retrieve.ts` | Términos, cobertura, ids nombrados, intención de leer o de cronología, piezas recuperadas, material recortado y contradicciones |
| `lib/ai/professions/despacho/quotes.ts` | Texto citable de cada pieza, verificación de fragmentos y el fragmento que usa el simulador |
| `lib/ai/professions/despacho/ladder-cost.ts` | Estimados por peldaño, reserva para el tope, exclusiones del fuerte y contrafactual directo |
| `lib/ai/professions/despacho/ladder-copy.ts` | Los textos de las respuestas armadas en el servidor (no está, cita literal, falla cerrada) en ES y EN |
| `lib/ai/professions/despacho/ladder-schema.ts` | El esquema de la escalera, sus peldaños, estados y motivos |
| `lib/ai/professions/limits.ts` | `DESPACHO_LADDER_CAP_USD`, el tope por pregunta que leen la escalera, la ficha y el cliente |
| `lib/ai/professions/despacho/{answer,guard,prompt,schema,simulator}.ts` | `answerDespacho` llama a la escalera; la guarda verifica fragmentos; el prompt del material recortado; el esquema con `quote` y `ladder`; el simulador exporta sus armados |
| `lib/ai/professions/trace.ts` | La razón `unverified_quote` y el paso `strong` |
| `components/ailab/professions/DespachoLadder.tsx` | La línea del peldaño, la escalera en la caja de cristal y el contador de la sesión |
| `components/ailab/professions/ladder-session.ts` | La suma del contador, pura y probada |
| `components/ailab/professions/ProductSheet.{tsx,module.scss}` | La línea de la escalera en la ficha de Despacho |
| `components/ailab/professions/{DespachoAgent,ProfessionTrace,ProfessionLive,ProfessionsStage}.tsx` | El peldaño en la respuesta, la cita con su fragmento, la escalera dentro de la caja, el contador y el texto de costo en vivo |
| `components/ailab/professions/Professions.module.scss` | Los estilos de la escalera |
| `content/ailab/professions/despacho/{suggested.ts,pregenerated.json}` | Dos sugeridas más y los pregenerados con la escalera |
| `content/ailab/professions/sheets.ts` | La ficha de Despacho con la escalera |
| `content/i18n/{es,en}/professions.json` | Los textos de la interfaz |
| `tests/unit/professions/**` | `ladder.test.ts` y los ajustes de las pruebas de la 049 a la respuesta nueva |
| `tests/e2e/professions.spec.ts` | La escalera en escritorio, celular y sin JavaScript |

## Enmiendas a archivos compartidos

Van en commits `base(057):` aparte, para que el integrador las revise solas:
1. `content/ailab/catalog.ts`, entrada `O1`:
   - el primer paso del flujo dice que la pregunta sube una escalera y que la respuesta muestra su peldaño y su ahorro;
   - una tarjeta de decisión nueva, «Una escalera de costo por pregunta», antes de la de las horas, que sigue de
     última.
2. `content/i18n/{es,en}/ailab.json`: `ailab.o1.privacy` dice que la pregunta propia primero la intentan las reglas y la
   búsqueda, sin salir del sitio, y que solo va a un proveedor si hace falta un modelo. El título y el resumen no
   cambian, así que la instrucción de Mini Cherced no crece.
3. `lib/ai/models.ts`: `TYPICAL_USE.despacho` pasa al promedio estimado por pregunta de las ocho sugeridas con la
   escalera (1.100 + 300 tokens en el barato y 1.000 + 300 en el fuerte), medido con los prompts reales. `O1` sigue
   apuntando al mismo uso.
4. `app/api/ailab/professions/despacho/route.ts` (no estaba en el pedido): en vivo, le pasa `assertMonthlyBudget` a la
   escalera para que lo pida antes de cada peldaño con modelo. Las guardas y los límites de la ruta no cambian.

No se toca el registro de estaciones (`content/ailab/route/index.ts`), ni `lib/ai/providers/**`, ni
`lib/ai/budget/**`.

## Contratos

**Consume:**

| Contrato | De | Uso |
|---|---|---|
| `generateJson` con `task`, `prefer`, `exclude`, `estimate` y `simulate` | 043 | Clasificar, barato y fuerte |
| `assertMonthlyBudget`, `BudgetExhaustedError` y `ProvidersUnavailableError` | 043 | Tope mensual antes de cada peldaño con modelo; falla cerrada si se alcanza o nadie responde |
| `costUsd`, `estimateTokens`, `modelFor`, `PAID_PROVIDERS` y `jsonSchemaOf` | 043 | Estimados, reservas, exclusiones y contrafactual |
| `classifyByRules`, `classifyQuestion`, `refusalFor` y `containsLaw` | 049 | Peldaño 1 y clasificación del peldaño 3 |
| `searchSegments`, `contentTerms`, `caseMaterial` y `professionPieces` | 049 | Peldaños 1 y 2, recuperación y material recortado |
| `guardDespacho` y `simulateDespacho` | 049 | La guarda de siempre y el simulador, que ahora cita con fragmento |
| `DESPACHO_CASE` y sus conjuntos cerrados | A4 | Contradicciones (relaciones y certeza `conflict`) |

**Produce:**

- `DespachoAnswer.ladder`:
  ```
  {
    resolvedAt: 'rules' | 'search' | 'cheap' | 'strong' | 'closed',
    steps: { rung, state: 'resolved' | 'passed' | 'skipped' | 'unreached', reason, detail, calls, costUsd, estimateUsd }[5],
    simulated,
    spentUsd,
    estimateUsd,
    capUsd,
    direct: { provider, model, inputTokens, outputTokens, usd },
    savedUsd,
    search: { terms, found, missing, pieces },
    negative: { terms, pieces, notFound, why } | null
  }
  ```
- `DespachoCitation.quote`: el fragmento verificado.
- `DespachoDeps` suma `assertBudget` y `capUsd`, los dos opcionales: la firma que usan la ruta, las evals y los
  pregenerados (`answerDespacho({ question, lang }, { port })`) no cambia.
- La razón de descarte `unverified_quote` y el paso de traza `strong`.

## Diseño de la escalera

1. **Reglas.** Primero `classifyByRules`: `law` y `outside` se resuelven aquí; `mixed` deja la parte del material para
   lo que sigue. Después, los ids: un `P` o un `H` que no existen resuelven con «no está». Después, la cobertura: los
   términos de contenido, sin las palabras de ubicar o leer («dice», «aparece», «say»…), se buscan en todo el caso; si
   menos de la mitad aparece, y la pregunta no pide una cronología ni nombra un id que existe, resuelve con «no está» y
   lo más cercano.
2. **Búsqueda.** Si la pregunta pide ubicar o leer («qué dice», «dónde aparece», «what does … say», «where does …») y
   una o más piezas cubren al menos tres cuartos de los términos, se arma la respuesta literal con el armado de pieza
   del simulador de la 049 y un fragmento por cita. Hasta tres piezas.
3. **Recuperación.** Los segmentos con al menos el 30 % del puntaje del primero, más los ids nombrados y, si es una
   cronología, toda la línea de tiempo. Las piezas recuperadas son las de esos segmentos y las de sus hechos y fechas;
   el material recortado lleva esas piezas, los hechos que las tocan y las fechas que salen de ellas.
4. **Contradicciones.** Entre los hechos y fechas recuperados: un hecho con una pieza que lo apoya y otra que lo
   contradice, o una fecha con certeza `conflict`.
5. **Barato.** El tope mensual con su reserva; `classifyQuestion`; si hay contradicción, el barato no redacta; si no,
   `generateJson` con `task: 'cheap'`, `estimate` y el material recortado. La guarda verifica y decide si alcanzó.
6. **Fuerte.** Si el barato no alcanzó o hubo contradicción: las reservas de cada proveedor para su modelo `strong`; se
   excluyen las que no caben en el tope; `prefer` es el proveedor que respondió el barato; el tope mensual con la
   reserva; `generateJson` con `task: 'strong'`.
7. **Falla cerrada.** La respuesta lleva el texto armado, sin citas, con lo que falta, y `ladder.negative`.
8. **Costos.** Cada peldaño lleva su costo real (la suma de sus llamadas) y su estimado: los tokens del prompt
   (`estimateTokens` del texto y del esquema) con una salida típica, al precio del modelo del proveedor que respondió
   o, si fue el simulador, de Gemini. El contrafactual es una llamada `strong` con `answerSystem` y `answerPrompt` de la
   049 (todo el material) y 800 tokens de salida.

## Decisiones de diseño

| Decisión | Por qué | Qué se sacrifica |
|---|---|---|
| La clasificación de derecho con modelo va en el peldaño 3, no en el 1 | El peldaño 1 es gratis, y las respuestas de los peldaños 1 y 2 son texto del caso, no de un modelo | Una pregunta de derecho que las reglas no ven, si pide ubicar algo, recibe la cita literal; la guarda de derecho igual filtra la salida |
| Los fragmentos se verifican contra el texto propio de la pieza (título, autor, fecha, nota y cuerpo) | «La cita existe en la pieza» es literal y comprobable | Las piezas de la A4 son breves, así que los fragmentos son cortos |
| Una pregunta con contradicción salta el barato | Pagar dos redacciones es más caro que una fuerte | Si el barato hubiera bastado, se paga de más |
| El contrafactual usa todo el material, como la 049 | Es la solución ingenua real: sin reglas ni recuperación | Es un estimado con salida típica, no una corrida |
| Gemini como referencia de lo simulado | Es la referencia de los costos del sitio | Con Claude Haiku el barato saldría más barato aún |
| El contador vive en el estado de la tarjeta | El principio IV no deja usar el almacenamiento del navegador para esto | Se pierde al recargar la página |
| Tope de 0,06 USD y no de 0,05 | La reserva del fuerte de Claude cubre su modelo de respaldo, más caro, y con la cronología completa pasaba de 0,05 | El peor mes sube de 15 a 18 USD, dentro del techo de 25 |
| Para la cita literal se prefiere la nota o el cuerpo de la pieza; el título, solo si no hay otra cosa | «¿Qué dice la remisión?» pide lo que dice, no cómo se llama | En piezas que solo traen título, el fragmento es el título |

## Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| El peldaño 1 dice «no está» de algo que sí está con otras palabras | Medio | Solo con menos de la mitad de los términos; muestra lo más cercano; P-5701 |
| Un modelo real cita con fragmentos parafraseados y todo sube al fuerte | Medio | La instrucción pide copiar letra por letra; la verificación ignora mayúsculas, tildes, comillas y espacios; el tope corta |
| La escalera cuesta más que ir directo en las preguntas difíciles | Bajo | Se muestra; el tope lo acota |
| Cambian las sugeridas y su prueba de pregenerados | Bajo | Se regeneran con el simulador y la prueba los compara con el código |
| Los textos de la 049 que fijan las pruebas cambian | Bajo | Solo se ajustan las pruebas propias de la línea |

## Validación

- `npx vitest run tests/unit/professions`, más `tests/unit/x0` (catálogo), `tests/unit/p7` (i18n) y `tests/unit/agent`
  (instrucción de Mini Cherced).
- `npm run lint` y `npm run typecheck`.
- `npx playwright test tests/e2e/professions.spec.ts` en `desktop-chromium`, `mobile-chromium` y `no-js`.
- `next dev --webpack` en el puerto 3156, sin llaves y con la base en memoria, con capturas del celular en Chromium y
  WebKit.
- `node scripts/check-private-names.mjs --base 041-base-ola5 --list …` con el diff en cero.

## Seguimiento de complejidad

Sin violaciones de la constitución.
