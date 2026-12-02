# Plan de implementación: 055 — Cotejo 0.3.0, reglas de oficio para specs

**Línea**: L13, ola 4 | **Fecha**: 29 de noviembre de 2026 | **Spec**: [spec.md](./spec.md) | **Base**:
[047](../047-cotejo-revisor-de-specs/plan.md) | **Estado**: provisional

## Resumen

La 055 suma tres reglas al núcleo determinista de Cotejo (`cotejo-core`) y publica la versión 0.3.0 de los paquetes,
en commits locales del repo `CHERCED-DEV/cotejo`:
- `structure.implementation-detail` (`note`): rutas con número de línea, tablas de archivos, bloques de shell y
  comandos en línea;
- `structure.excludes-required` (`warning`): «No incluye» que falta, está vacío o solo trae relleno, en `cherced` y
  `breve`;
- `structure.compound-criterion` (`note`): criterios con dos metas numéricas o dos resultados con verbo propio.

En el sitio solo entra la spec. El paso del sitio a la 0.3.0 es del integrador, con la lista que deja el reporte.

## Contexto técnico

- **Lenguaje:** TypeScript estricto, el del repo de Cotejo. El núcleo sigue puro, síncrono y sin dependencias, y
  corre igual en Node 20+ y en un Web Worker.
- **Dependencias:** ninguna nueva en ningún repo. El `node_modules` de Cotejo es propio y no se toca.
- **Pruebas:** Vitest en el repo de Cotejo, con casos positivos y negativos por regla en los dos idiomas, más el
  contrato, la reproducibilidad y la métrica sintética que ya existen.
- **Node:** 22.16 para la suite, anteponiendo `C:\Users\HITMA\AppData\Local\nvm\v22.16.0` al PATH. El bench se
  corre con el Node por defecto de la máquina (20.19.0), el mismo de la medición publicada de la 0.2.0, para que las
  cifras se puedan comparar.
- **Metas de rendimiento:** C1 en 1 s o menos con 10.000 líneas (SC-4707), con las tres reglas nuevas en una sola
  pasada por unidad.

## Verificación de la constitución

| Principio | Cómo se cumple |
|---|---|
| **I. Evolución, no reemplazo** | Suma reglas sin cambiar las que existen. En `breve`, la falta y el vacío siguen saliendo con la regla y la severidad de antes. La A11 no cambia |
| II. Glass sobre movimiento | No toca la interfaz |
| **III. Seguridad real** | El núcleo sigue sin red, sin sistema de archivos y sin ejecutar nada. Las corridas sobre el sitio son de solo lectura, con un script en el scratchpad |
| IV. Contenido como datos | Las reglas, su vocabulario y sus mensajes viven en YAML, en español y en inglés |
| V. Rendimiento y accesibilidad | C1 sigue dentro de SC-4707; la medición se repite y se publica |
| VI. Calidad verificable | Casos positivos y negativos por regla y por idioma; tipos, lint, pruebas, chequeo del Worker y bench antes de reportar |
| **VII. Propiedad exclusiva** | En el sitio, la L13 solo escribe `specs/055-cotejo-reglas-de-oficio/`. El repo de Cotejo es de la línea; el push y el release son de la sesión principal |
| **VIII. Simplicidad operativa** | Sin servidores, variables, dependencias ni cuentas nuevas |

No hay violaciones que justificar.

## Rutas propias de la línea

| Dónde | Ruta | Qué va |
|---|---|---|
| Sitio | `specs/055-cotejo-reglas-de-oficio/**` | Spec, plan y tareas |
| Cotejo | `rules/cotejo/structure.{implementation-detail,excludes-required,compound-criterion}.yml` | Las tres reglas como datos |
| Cotejo | `rules/cotejo/structure.missing-section.yml` y `rules/cotejo.yml` | `outOfScope` sale de las recomendadas de `cherced`; el conjunto pasa a 1.1.0 |
| Cotejo | `rules/dictionaries/{es,en}.yml` | Vocabulario nuevo (ver «Contratos») |
| Cotejo | `packages/core/src/rules/craft.ts` | Las tres reglas, en un módulo propio |
| Cotejo | `packages/core/src/{ingest,types,rules-data,findings}.ts`, `rules/{context,structure,index}.ts` | Lo que las reglas necesitan del modelo del documento y del contexto |
| Cotejo | `packages/core/src/parse.ts` y `packages/core/test/rules/data.test.ts` | El arreglo del ítem de lista vacío, con sus pruebas de regresión (salió al medir) |
| Cotejo | `packages/core/src/default-rules.ts` | Regenerado desde los YAML |
| Cotejo | `packages/core/test/rules/craft.test.ts` | Casos positivos y negativos en ES y EN |
| Cotejo | `package.json`, `package-lock.json`, `packages/*/package.json`, `action/package.json`, `packages/core/src/version.ts` | 0.3.0 |
| Cotejo | `README.md`, `README.en.md`, `bench/results/**` | Reglas nuevas, «Cambios» y medición |

## Enmiendas a archivos compartidos

**Ninguna en el sitio.** La línea no toca archivos compartidos, así que no hay commits `base(055):`. Lo que el
integrador cambia al pasar el sitio a la 0.3.0 queda en el reporte y en «Cómo quedó»:
- las tres URL del tarball y el lock;
- la versión fijada en la prueba de contrato del sitio (`PINNED`);
- la verdad de la muestra o sus pruebas, solo si las reglas nuevas dan hallazgos legítimos sobre ella;
- los textos de la A11 que citen la versión.

## Contratos

**Consume:** el núcleo 0.2.0 tal cual: `analyze`, `ingest`, `makeFinding`, `extendRuleSet`, los diccionarios y el
contexto de reglas.

**Produce:** `cotejo-core` 0.3.0, con el contrato del plan de la 047 y cambios solo aditivos:
- **Reglas nuevas** en `DEFAULT_RULES`, las tres en la familia `structure`:

  | Regla | Nivel | Tipo | Perfiles | Componentes |
  |---|---|---|---|---|
  | `structure.implementation-detail` | `note` | `fact` | `speckit`, `cherced`, `breve` | `kind` (`path-line`, `file-table`, `shell-block`, `command`) y `detail` |
  | `structure.excludes-required` | `warning` | `fact` | `cherced`, `breve` | `reason` (`missing`, `empty`, `placeholder`), `section` y `detail` |
  | `structure.compound-criterion` | `note` | `signal`, peso 0,6 | todos, y sin perfil | `criterion`, `reason` (`figures`, `results`, `actions`), `first` y `second` |

- **Diccionarios:** nueve listas nuevas: `resultVerbs`, `comparatorsBefore`, `comparatorsAfter`, `determiners`,
  `preverbs` (clíticos, pronombres y adverbios que van antes del verbo), `relativeWords`, `conjunctions`,
  `emptyMarkers` y `fileColumns`. Un diccionario propio sin ellas sigue siendo válido: quedan vacías.
- **Parámetros de las reglas:**
  - `implementation-detail`: `shellLanguages`, `shellCommands`, `fileExtensions`, `skipSections`, `minFileRows` (2)
    y las frases de cada tipo en `es.<tipo>` y `en.<tipo>`;
  - `excludes-required`: las frases de cada motivo en `es.<motivo>` y `en.<motivo>`;
  - `compound-criterion`: `scenarioResults` (`false`), `window` (4), `thenWords` y las frases del sujeto y de cada
    motivo.
- **Modelo del documento:** `DocModel` suma `tables` (encabezado, línea y filas de cada tabla) y `codeBlocks` (línea,
  fin, marca y sección de cada bloque), y cada `Unit` suma `source` (`item`, `paragraph`, `row` o `heading`).
- **Hallazgos:** `makeFinding` acepta `langVars`, variables propias de cada idioma para los mensajes. La forma del
  hallazgo no cambia.

## Diseño de las reglas

**`structure.implementation-detail`.**
1. Ruta con línea: una expresión sobre el texto de cada unidad (incluido el código en línea) y sobre las URL de sus
   enlaces. Pide nombre con extensión que empieza por letra y `:n`, `:n:m` o `#Ln`. Una hora o una versión no tienen
   extensión.
2. Tabla de archivos: el encabezado tiene una columna de `fileColumns`, o al menos `minFileRows` filas y la mitad o
   más empiezan con una ruta.
3. Bloque de shell: la marca del bloque está en `shellLanguages`, o el bloque no tiene marca y su primera línea empieza
   con `$` o con un comando de `shellCommands`.
4. Comando en línea: código en línea que empieza con un comando de `shellCommands` seguido de un argumento.
5. Una nota por unidad y tipo, una por tabla y una por bloque. Las secciones de `skipSections` y sus hijas se saltan.

**`structure.excludes-required`.**
1. Falta: si la sección no está y `structure.missing-section` no la exige ya en el perfil, sale la advertencia.
2. Vacía: si `structure.empty-excludes` está activa (en `breve`), manda ella; si no, sale la advertencia y no sale
   `structure.empty-section`.
3. Relleno: todas las unidades de la sección, sin signos, están en `emptyMarkers`. Un marcador pendiente no cuenta,
   porque ya lo marca su regla.

**`structure.compound-criterion`.**
1. Criterios: unidades de tipo criterio con ID, o ítems sin ID dentro de una sección de criterios. Un criterio con
   subpuntos se junta con ellos y da una sola nota.
2. Escenario: si el texto tiene «entonces» o «then», el resultado es lo que sigue. Dos marcas de resultado son dos
   acciones encadenadas.
3. Metas: un número que no es etiqueta (ni año, ni versión, ni percentil) con un comparador justo antes o justo
   después. Dos metas con valor o unidad distintos son compuestas.
4. Resultados: el texto, sin paréntesis, comillas ni código, se parte en «y», «e» o «and». Es compuesto si la parte
   izquierda tiene un verbo (que no siga a un determinante) y la derecha empieza una oración: un verbo o un modal,
   tras negaciones y `preverbs`, o un determinante con un verbo desde la segunda palabra y dentro de `window`, sin
   pasar por un relativo. La palabra que sigue al determinante es el sustantivo, así «la carga y la exportación
   tardan» no cuenta. En escenarios solo cuenta con `scenarioResults`.
5. Las frases de la nota citan las dos partes, recortadas, para que se vea qué partir.

## Decisiones de diseño

| Decisión | Por qué | Qué se sacrifica |
|---|---|---|
| Las tres reglas en `structure` | El sitio y la 046 traducen y agrupan por familia. Una familia nueva pedía textos y mapas nuevos en los dos | El filtro por familia no las separa de las demás de estructura; el filtro por regla sí |
| La falta y el vacío de `breve` siguen con sus reglas | La 046 bloquea con el vacío y las pruebas de contrato de los dos repos lo fijan en error | En `breve`, la regla nueva solo aporta el relleno |
| Escenarios: dos acciones sí, dos resultados no | En BDD, varios efectos de una acción son una conducta. Marcarlos llenaba de notas casi todas las specs | Se escapan escenarios que de verdad juntan dos cosas; el parámetro las enciende |
| Metas con comparador, no cualquier número | «5 s o menos para 10.000 pedidos» es una meta con su carga | Se escapan metas escritas sin comparador («a 60 cuadros por segundo») |
| Verbos de una lista y no análisis gramatical | El núcleo no tiene dependencias y debe correr en un Worker | Un verbo fuera de la lista no cuenta; los equipos suman los suyos |
| Se saltan las secciones de cierre | Son el acta de lo construido y deben nombrar archivos y comandos | Una spec que esconde el plan en «Cómo quedó» no se marca |
| Rutas solo con número de línea | Una ruta suelta es una referencia normal; con línea, envejece con cada commit | Una spec llena de rutas sin línea no se marca |

## Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| La regla de criterios compuestos marca casi todo | Alto | Nota, no advertencia; escenarios sin resultados múltiples por defecto; medición sobre todas las specs del portafolio antes de cerrar (SC-5505) |
| Una regla nueva ensucia la muestra de la A11 | Alto | Corrida en solo lectura sobre las dos muestras; si es ruido se ajusta la regla, y si es legítimo se anota para el integrador |
| Hallazgos dobles con las reglas de estructura que ya existen | Medio | Precedencias explícitas en el código y pruebas que lo fijan |
| C1 se pasa de 1 s | Medio | Una sola pasada por unidad, expresiones compiladas una vez y bench antes de cerrar |
| Cambia el hash de configuración de todos los reportes | Bajo | Es esperado al sumar reglas; se dice en «Cambios» |

## Validación

- En Cotejo, con Node 22: `npm run typecheck`, `npm run lint`, `npm test` y `npm run check:worker`.
- En Cotejo, con el Node por defecto: `npm run rules` para regenerar `default-rules.ts` y `npm run bench`.
- Un script de solo lectura en el scratchpad que importa el núcleo construido y corre las reglas sobre
  `content/ailab/cotejo/sample.{es,en}.md` y sobre `specs/*/spec.md` del worktree.
- `node scripts/check-private-names.mjs --base 041-base-ola4 --list …` en el worktree del sitio, con el diff en cero.

## Seguimiento de complejidad

Sin violaciones de la constitución.
