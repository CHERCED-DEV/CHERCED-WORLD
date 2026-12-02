# Plan de implementación: 056 — Guardarraíles de costo de LLM

**Línea**: L15, ola 5 | **Fecha**: 2 de diciembre de 2026 | **Spec**: [spec.md](./spec.md) | **Base**:
[043](../043-tres-proveedores-y-arena/plan.md) y [045](../045-tablero-de-ingenieria/plan.md) | **Estado**: provisional

## Resumen

La 056 crea `costo-llm`, un repo nuevo y local con tres piezas sobre un mismo núcleo:
- **el núcleo** (`src/core/`): puro, síncrono y sin dependencias. Recibe el texto del presupuesto y dos lectores de
  archivos (base y cabeza) y devuelve el reporte;
- **la CLI** (`costo-llm check`): lee la cabeza del disco y la base de git o de una carpeta;
- **la Action** (`action.yml`, Node 24): lee la base del PR desde el evento, escribe anotaciones, el resumen del job,
  las salidas y el JSON.

En el sitio entran la spec, el presupuesto de ejemplo `.costo-llm.yml` en la raíz, una prueba que lo amarra a los
datos del sitio y el reporte de la CLI en «Cómo quedó».

## Contexto técnico

- **Lenguaje:** TypeScript estricto, ESM, `module` y `moduleResolution` en `NodeNext`. El build es `tsc` a `dist/`,
  sin bundler, porque no hay dependencias de ejecución. `dist/` se versiona: una Action de JavaScript corre lo que
  está en el commit.
- **Dependencias de desarrollo, con versión exacta,** las mismas del sitio: `typescript` 5.9.3, `vitest` 5.0.5,
  `eslint` 9.39.5, `@eslint/js` 9.39.5, `typescript-eslint` 8.72.1 y `@types/node` 22.20.5. Ninguna de ejecución.
- **Node:** 22.16 para pruebas y build, anteponiendo `C:\Users\HITMA\AppData\Local\nvm\v22.16.0` al PATH. La Action
  declara `node24`, el runtime vigente de GitHub. El código compila a ES2022, que corre igual en los dos.
- **Pruebas:** Vitest en el repo nuevo. Núcleo, CLI y Action con dobles del entorno y del sistema de archivos, más una
  prueba de integración con un repo de git temporal y una de reproducibilidad entre procesos.
- **Metas de rendimiento:** el análisis del sitio en 2 s o menos (SC-5607).

## Verificación de la constitución

| Principio | Cómo se cumple |
|---|---|
| **I. Evolución, no reemplazo** | El sitio no cambia de forma: suma un archivo de datos en la raíz y una prueba. Nada existente se mueve |
| II. Glass sobre movimiento | No toca la interfaz |
| **III. Seguridad real** | La herramienta no ejecuta código del repo, no usa la red ni secretos y no lee rutas fuera del repo. La base se lee con `git show` sin shell y con el ref validado |
| IV. Contenido como datos | El presupuesto, los precios y los topes son datos versionados. Los mensajes salen de códigos de hallazgo, en dos idiomas |
| V. Rendimiento y accesibilidad | El análisis del sitio en 2 s o menos. El resumen usa tablas con encabezados |
| VI. Calidad verificable | Pruebas por módulo, por estado de tope y de reproducibilidad; lint y tipos. La prueba del sitio amarra el presupuesto a sus fuentes |
| **VII. Propiedad exclusiva** | En el sitio, la L15 solo escribe `specs/056-guardarrailes-de-costo/`, `.costo-llm.yml` y `tests/unit/costo/`. El repo nuevo es de la línea |
| **VIII. Simplicidad operativa** | Sin servidores, variables, cuentas ni dependencias de ejecución. Sin workflow en el sitio hasta P-5602 |

No hay violaciones que justificar.

## Rutas propias de la línea

| Dónde | Ruta | Qué va |
|---|---|---|
| Sitio | `specs/056-guardarrailes-de-costo/**` | Spec, plan, tareas y el reporte JSON de la CLI |
| Sitio | `.costo-llm.yml` | Presupuesto de ejemplo del sitio (nuevo) |
| Sitio | `tests/unit/costo/**` | La prueba que amarra el presupuesto a precios, libro y topes diarios |
| Repo nuevo | `src/core/**` | Núcleo puro |
| Repo nuevo | `src/cli.ts`, `src/bin.ts`, `src/action.ts`, `src/action-main.ts`, `src/io/**` | CLI, Action y lectores |
| Repo nuevo | `test/**` | Pruebas y fixtures ficticios |
| Repo nuevo | `action.yml`, `dist/**` | La Action y su build |
| Repo nuevo | `examples/**` | Un presupuesto de ejemplo ficticio |
| Repo nuevo | `README.md`, `README.en.md`, `LICENSE`, `package.json`, `tsconfig*.json`, `eslint.config.js`, `vitest.config.ts`, `.gitignore` | Proyecto |

## Enmiendas a archivos compartidos

**Ninguna.** La línea no modifica archivos existentes del sitio, así que no hay commits `base(056):`.
`.costo-llm.yml` es nuevo y de la línea. No se toca `lib/ai/providers/**`, `lib/ai/budget/**`, el registro de
estaciones ni la instrucción de Mini Cherced.

Lo pendiente del integrador queda en «Cómo quedó»: el workflow (P-5602) y, si el autor lo pide, una tarjeta o una
línea en el tablero de ingeniería (P-5612).

## Contratos

**Consume, del sitio, en solo lectura y como datos:**
- `lib/ai/pricing.ts`: `MODEL_PRICES` y `PRICE_SOURCES`, copiados al presupuesto y amarrados por la prueba;
- `lib/ai/models.ts`: `TYPICAL_USE`, leído en estático por la herramienta;
- `lib/ai/budget/config.ts`: `BUDGET_CAP_USD` y `BUDGET_TARGET_USD`, para la prueba;
- `lib/security/rate-limit.ts`: los topes diarios globales de cada línea de gasto, para la prueba;
- `lib/ai/spend.ts`: las líneas de gasto y su consumo, para la prueba (a través de `spendToday` con un repo doble);
- `content/**/results.json` de las seis baterías publicadas en la 045;
- `lib/ai/kb/prompt.ts`: `KB_SYSTEM`, el prompt de la base de conocimiento.

**Produce:**

1. **El formato del presupuesto, versión 1.** Claves en inglés:

   | Clave | Qué es |
   |---|---|
   | `version` | `1` |
   | `prices.maxAgeDays` | Días máximos desde la revisión de un precio (opcional) |
   | `prices.providers.<id>` | `source` (URL) y `checkedAt` (AAAA-MM-DD) |
   | `prices.models.<id>` | `provider`, `input`, `output` (USD por millón de tokens de texto), y opcionales `modalities.<audio\|image\|video>` con `input` y `output`, `longContext` con `above`, `input` y `output`, y `validUntil` |
   | `usage[]` | `path` y `export` (opcional): dónde leer los consumos |
   | `evals[]` | `path`, `feature`, y opcionales `provider` y `model` |
   | `features.<id>` | `use` (por defecto, el id), `line`, y `perDay` o `perMonth` |
   | `prompts[]` | `path`, `export` (opcional), `features`, `callsPerRun` (por defecto 1) y `model` (opcional) |
   | `limits[]` | `id`, `period` (`run`, `day` o `month`), `usd`, `kind` (`ceiling` o `goal`), y filtros `features`, `line` y `provider` |

   Un consumo tiene la forma `{ model, input, output, calls?, also? }`, donde `input` y `output` son un número (tokens
   de texto) o un mapa por modalidad, y `also` es una lista de consumos con la misma forma.

2. **El reporte, esquema `costo-llm/report@1`:** `schema`, `tool`, `version`, `counter`, `mode`, `asOf`, `inputs`
   (ruta, lado y SHA-256 de cada archivo leído), `budget`, `features`, `prompts`, `limits`, `findings`, `totals`,
   `verdict` y `hash`. El dinero va en USD con 6 decimales como máximo.

3. **Los códigos de hallazgo:** `limit-breach`, `limit-worse`, `limit-over`, `goal-breach`, `goal-worse`,
   `goal-over`, `unknown-model-new`, `unknown-model`, `budget-changed`, `price-expired`, `price-stale`,
   `modality-fallback`, `usage-unreadable`, `source-missing`, `feature-missing`, `evals-no-real-run`,
   `unquantified`, `prompt-unreadable`, `prompt-covered`, `usage-changed`, `prompt-changed`, `unused-usage`.

4. **La CLI:** `costo-llm check` con `--root`, `--budget`, `--base` o `--base-dir`, `--as-of`, `--mode`,
   `--format` (`markdown` o `json`), `--lang`, `--out` y `--annotations`; y `costo-llm tokens <archivo>`. Salida 0, 1
   o 2 como pide FR-5635.

5. **La Action:** entradas `budget`, `mode`, `base`, `as-of`, `language` y `report-path`; salidas `verdict`, `hash`,
   `month-delta-usd` y `report`.

## Diseño del núcleo

1. **YAML acotado** (`yaml.ts`): mapas y listas por indentación con espacios, escalares simples y con comillas,
   comentarios, mapas y listas en línea. Rechaza tabuladores, anclas, alias, etiquetas, bloques `|` y `>` y claves
   repetidas. Cada nodo guarda su línea. Las fechas quedan como texto.
2. **Lector estático de literales** (`literal.ts`): un tokenizador de TypeScript (comentarios, textos, plantillas sin
   `${}`, números con `_`) y un analizador de expresiones literales: objetos, listas, textos, números, booleanos,
   `null`, referencias a constantes del mismo archivo, acceso por punto o corchete, `...` en objetos y listas,
   `.join(sep)` sobre listas de textos, `+` entre textos, y `as` o `satisfies` (se saltan). Lo demás queda como «no
   leído», con su línea. Cada propiedad guarda la línea de su clave.
3. **Presupuesto** (`budget.ts`): valida el árbol del YAML contra el formato y lo vuelve tipos. Junta todos los
   errores con su línea.
4. **Dinero** (`money.ts`): `bigint` en pico-USD (10⁻¹² USD). Los precios se leen como decimales exactos a
   micro-USD por millón de tokens, y así `tokens × precio` da pico-USD sin redondeo. Volúmenes en centésimas de
   corrida por mes. Redondeo mitad hacia arriba al pasar a micro-USD.
5. **Contador `aprox-1`** (`tokens.ts`): recorre el texto por tramos. Letras: un token por cada 4 (con sus marcas);
   ideogramas, kana y hangul: uno por carácter; dígitos: uno por cada 3; un espacio o tabulador solo: cero; otro tramo
   de espacios: uno; cualquier otro signo: uno. No es el tokenizador de ningún proveedor.
6. **Foto** (`snapshot.ts`): con un lado (base o cabeza), lee consumos, evals y prompts, y calcula cada funcionalidad:
   costo por corrida, por proveedor, tokens y, con volumen, por día y por mes.
7. **Comparación** (`compare.ts`): suma a la cabeza el delta de los prompts (salvo que el consumo declarado cambie),
   mide cada tope en los dos lados, clasifica su estado y arma los hallazgos.
8. **Reporte** (`report.ts`): JSON canónico (claves ordenadas), SHA-256 propio en TypeScript, y el veredicto.
9. **Salidas** (`markdown.ts`, `annotations.ts`, `messages.ts`): el resumen y los comandos de flujo en español o en
   inglés, siempre desde el JSON.

## Decisiones de diseño

| Decisión | Por qué | Qué se sacrifica |
|---|---|---|
| Lector estático en lugar de ejecutar el código | Una Action que ejecuta código de un PR es una puerta abierta; leer datos no lo es | Los consumos calculados con funciones no se leen; salen como aviso |
| El presupuesto de la cabeza en los dos lados | El delta mide el cambio del código, no el del presupuesto | Un PR que baja un precio cambia el después y el antes; por eso el cambio del presupuesto sale como advertencia |
| Trinquete en los techos ya pasados | Bloquear todo PR cuando el techo ya estaba pasado hace que se apague la guarda | Un techo pasado puede seguir pasado mucho tiempo; sale como advertencia en cada PR |
| Dinero en `bigint` | Sin coma flotante, `0,1 + 0,2` no aparece en el reporte y el hash no depende de sumas | Código algo más largo |
| SHA-256 propio | El núcleo corre igual fuera de Node | Unas 60 líneas, probadas contra `node:crypto` |
| YAML acotado propio | Sin dependencias de ejecución no hace falta bundler, y cada nodo trae su línea para las anotaciones | No acepta todo YAML; el README dice qué sí |
| Contador propio y aproximado | Sin red ni tablas de vocabulario de cada proveedor | El número absoluto puede errar; el delta es lo que importa |
| Mes de 30 días | El reporte no depende del calendario | Un mes de 31 días da 3 % más |
| `dist/` versionado | Una Action de JavaScript corre el commit tal cual | Hay que reconstruir antes de cada commit; una prueba lo vigila |

## Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| El contador se aleja de los tokenizadores reales | Medio | Se dice en el README y en el reporte (nombre del contador); sirve para deltas; los costos medidos de evals mandan |
| El lector estático no entiende el archivo de consumos de otro repo | Medio | Avisos con línea; JSON y YAML como alternativa |
| Un PR baja precios para pasar | Medio | `budget-changed` nombra cada precio y tope que cambia |
| La base no está en el checkout | Bajo | Mensaje con la solución (`fetch-depth: 0`) y salida 2 |
| El presupuesto del sitio se separa de sus fuentes | Medio | La prueba del sitio lo amarra a precios, libro y topes diarios |

## Validación

- En el repo nuevo, con Node 22.16: `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`, más la prueba
  que compara `dist/` con un build nuevo.
- En el sitio: `npx vitest run tests/unit/costo`, `npm run lint` y `npm run typecheck`, y las pruebas que leen
  `specs/` (`tests/unit/engineering/specs.test.ts`, `tests/unit/mcp/sources.test.ts`).
- La CLI sobre el sitio: `node <repo>/dist/bin.js check --root <worktree> --base 041-base-ola5 --as-of 2026-12-02`,
  con el JSON en la carpeta de la spec y el Markdown en «Cómo quedó».
- SC-5605: un script del scratchpad corre `typicalCostUsd` del sitio con Node 22 y lo compara con el JSON.
- El escaneo del historial del repo nuevo, con un script del scratchpad.
- `node scripts/check-private-names.mjs --base 041-base-ola5 --list …` en el sitio, con el diff en cero.

## Seguimiento de complejidad

Sin violaciones de la constitución.
