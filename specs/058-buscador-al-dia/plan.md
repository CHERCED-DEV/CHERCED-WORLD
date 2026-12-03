# Plan de implementación: 058 — El buscador y Mini Cherced al día

**Línea**: L17, ola 6 | **Fecha**: 2 de diciembre de 2026 | **Spec**: [spec.md](./spec.md) | **Base**:
[001](../001-evolutivo-cherced-world/plan.md) (el índice), [004](../004-contenido-presente/plan.md) (su versión 2) y
[044](../044-mcp-publico-del-portafolio/plan.md) (el MCP) | **Estado**: provisional

## Resumen

`buildSearchIndex(lang)` suma dos familias de documentos:
1. **Tarjetas:** una por cada entrada de `labCatalog`, armada con sus textos localizados, el texto de «dónde corre» de
   `ailab.json` y el ancla de `LabCard`.
2. **Páginas nuevas:** una por cada ruta de una lista fija (`SITE_PAGE_IDS`), con sus textos de i18n o de su módulo de
   textos.

Los hechos del índice suman `sitePages` (id, título y URL), y el mapa de Mini Cherced los lista. La sección de
experimentos del mapa pasa a id y título, con una línea de búsqueda. El simulador limpia la pregunta antes de buscar y
presenta las tarjetas. La paleta agrupa las tarjetas en «Proyectos» y deja su lista inicial igual. La A6 filtra las dos
familias de su catálogo de evidencia.

## Contexto técnico

- **Lenguaje:** TypeScript estricto.
- **Dependencias:** ninguna nueva.
  - MiniSearch (`lib/search/searcher.ts`) y la caja de cristal (`lib/ailab/search/glassbox.ts`), sin cambiarlas.
  - Los vectores de la A5 (`lib/ailab/search/meaning-build.ts`), sin cambiarlos: leen `buildSearchIndex`.
- **Almacenamiento:** ninguno. El índice se arma en el servidor y `/api/search-index/{lang}` lo sirve estático.
- **Pruebas:**
  - Vitest con el índice real (`buildSearchIndex`) y el registro de posts desde disco, como las pruebas de la 044.
  - El e2e de la paleta (`tests/e2e/p6/palette.spec.ts` y el bloque de la paleta de `tests/e2e/l5/experience.spec.ts`) y
    uno propio, `tests/e2e/buscador.spec.ts`, en `desktop-chromium` y `no-js`.
  - Sin llamadas reales: nada de esto usa el puerto de modelos.
- **Metas de rendimiento:**
  - el índice de cada idioma crece en 31 documentos (25 tarjetas y 6 páginas); el peso del JSON se mide;
  - los vectores de la A5 embeben 31 pasajes más por idioma, cada uno con el tope de 1.600 caracteres de siempre.

## Verificación de la constitución

| Principio | Cómo se cumple |
|---|---|
| **I. Evolución, no reemplazo** | El índice, la paleta, Mini Cherced y el MCP siguen como están y aprenden más. La paleta vacía, sus grupos y su diseño no cambian. La identidad de Mini Cherced vuelve a caber entera |
| II. Glass sobre movimiento | Sin interfaz nueva: la paleta y la traza de Mini Cherced pintan los resultados con sus estilos de siempre |
| **III. Seguridad real** | Los documentos nuevos solo traen texto público del catálogo y de las páginas. Las rutas que Mini Cherced puede abrir siguen saliendo del índice (`safeSitePath`). Nada del visitante entra al índice |
| IV. Contenido como datos | Los documentos se derivan del catálogo y de i18n; el texto del recorrido por el código pasa de la página a `ailab.json`. El índice se sirve estático |
| V. Rendimiento y accesibilidad | La paleta baja el índice solo al abrirse; el aumento se mide. Los vectores de la A5 conservan su tope por pasaje. Sin cambios de accesibilidad: las opciones nuevas usan el mismo patrón |
| VI. Calidad verificable | Pruebas del índice, de URLs que existen, del tope con los 10 ejemplos y el margen, del simulador, del MCP y de la paleta con el índice real, más el e2e |
| **VII. Propiedad exclusiva** | Solo toca las rutas de la L17. Las enmiendas compartidas van en commits `base(058):` aparte |
| **VIII. Simplicidad operativa** | Sin dependencias, variables, servicios ni tipos de documento nuevos. Un solo índice para todos |

No hay violaciones que justificar.

## Rutas propias de la línea

| Ruta | Qué va |
|---|---|
| `lib/search/pages.ts` | `SITE_PAGE_IDS`, `SITE_PAGE_PATHS` y `SITE_PAGE_KEYWORDS` (las 6 páginas), `isSitePageDoc`, `LAB_PATH`, `LAB_DOC_PREFIX`, `LAB_ANCHOR_PREFIX`, `labDocId`, `isLabDoc` y `labCardUrl` |
| `lib/search/lab.ts` | `labDocs(lang, ailab)`: un documento por tarjeta |
| `lib/search/site-pages.ts` | `sitePageDocs(lang, dicts)`: un documento por página nueva, con sus textos; `sitePageFacts` |
| `lib/search/build-index.ts` | Suma las dos familias a `docs` y `sitePages` a los hechos |
| `lib/search/types.ts` | `SitePageFact` y `AssistantFacts.sitePages` |
| `lib/ai/agent/knowledge.ts` | El mapa con las páginas nuevas y los experimentos por id y título (`labIntro`, `labLine`), y `LAB_GROWTH_CARDS` |
| `lib/ai/agent/simulator.ts` | `simulatorQuery`, `isLabCardRoute` y la respuesta para una tarjeta del AI Lab |
| `lib/mcp/servers/portafolio/tools/search.ts` | La descripción de `search_portfolio` |
| `tests/unit/search/**` | El índice, las URLs que existen y la paleta con el índice real |
| `tests/unit/agent/**` | El tope con los 10 ejemplos y el margen, y el simulador con el índice real |
| `tests/unit/mcp/**` | `search_portfolio`, `search` y `fetch` con tarjetas y páginas nuevas |
| `tests/e2e/buscador.spec.ts` | La paleta encuentra tarjetas y páginas nuevas, y la paleta sin JavaScript no se rompe |
| `specs/058-buscador-al-dia/**` | Spec, plan y tareas |

## Enmiendas a archivos compartidos

Van en commits `base(058):` aparte, para que el integrador las revise solas:
1. `content/i18n/{es,en}/ailab.json` y `app/[lang]/ai-lab/codigo/page.tsx`: el título y la descripción del recorrido
   por el código pasan de la constante de la página a `ailab.codeTour.meta.title` y `ailab.codeTour.meta.description`,
   con el mismo texto. La página los lee de ahí y el índice también.
2. `lib/ai/match/{catalog,simulator}.ts`: la A6 arma su evidencia sin las tarjetas ni las páginas nuevas, con Gemini y
   con su simulador (FR-5819).
3. `components/experience/palette-model.ts`: las tarjetas van al grupo «Proyectos», y la lista de la paleta vacía deja
   fuera las páginas nuevas (FR-5818). Primero iban a «Páginas»; el e2e de la 004 llevó las tarjetas a «Proyectos», en un
   commit `base(058):` aparte.
4. `components/ailab/agent/AgentStage.tsx`: el simulador llama a `buscar_en_el_sitio` con `simulatorQuery(pregunta)`
   en lugar de la pregunta entera (FR-5814).
5. (Salió al construir) `lib/ai/agent/tools.ts`: `sourceTitle` busca primero la ruta exacta, si un solo documento la
   tiene, y después la página sin ancla. Sin esto, `mostrar_fuente` con `/ai-lab#lab-…` tomaba el título de la primera
   tarjeta del índice (FR-5813).
6. (Salió al construir) Pruebas de lectores del índice que fijaban la lista de rutas o el catálogo completo:
   - `tests/unit/l5/assistant.test.ts`: la lista de rutas públicas suma las tarjetas y las páginas nuevas;
   - `tests/unit/match/match.test.ts`, en el commit de la A6: el catálogo trae todo el índice salvo las dos familias.

No se tocan el catálogo del AI Lab (`content/ailab/catalog.ts`), el registro de estaciones de la ruta, ni
`lib/ai/providers/**` ni `lib/ai/budget/**`.

## Contratos

**Consume:**

| Contrato | De | Uso |
|---|---|---|
| `SearchIndex` y `SearchDoc`, versión 2 | 001 y 004 | El índice al que se suman documentos |
| `labCatalog` y `LabExperiment` | AI Lab | Título, resumen, dónde corre, motor, tema, recorrido y decisiones de cada tarjeta |
| El ancla `lab-<id en minúsculas>` (`labCardId`) | `LabCard` | La URL de cada tarjeta; una prueba la compara con la del componente |
| `ailab.runsIn.*` y `ailab.theme.*` | `ailab.json` | «Dónde corre» y el tema de cada tarjeta |
| Textos de las páginas: `engineering.*`, `fabrica.*`, `mcp.*`, `route.*`, `ailab.codeTour.*` y `evalsCopy` | 045, 052, 044, 042, el recorrido por el código y las evals | Título y texto de cada página nueva |
| `createGlassBox`, `searchSite` y `safeSitePath` | A5 y Mini Cherced | Cómo se busca y qué rutas se pueden abrir, sin cambios |
| `search_portfolio`, `search`, `fetch` y la prueba de fuentes | 044 | Los resultados del MCP, sin cambios de esquema |

**Produce:**

- Documentos `lab:<id>` de tipo `section` y `page:<id>` de tipo `page`, con URL relativa al idioma.
- `AssistantFacts.sitePages: { id, title, url }[]`.
- `SITE_PAGE_IDS`, `SITE_PAGE_PATHS`, `isSitePageDoc`, `LAB_DOC_PREFIX`, `labDocId`, `isLabDoc` y `labCardUrl` en `lib/search/pages.ts`, sin
  dependencias de servidor, para que la paleta y la A6 los usen.
- `simulatorQuery(question)` e `isLabCardRoute(path)` en el simulador.
- `LAB_GROWTH_CARDS = 10` en `knowledge.ts`: el margen que la prueba del tope exige.

## Diseño

### El documento de una tarjeta

- **Id:** `lab:<id>`, por ejemplo `lab:A11`. Tipo `section` (P-5801).
- **Título:** `title[lang]`.
- **Texto**, en este orden, cada parte como frase:
  1. el resumen, para que la primera frase del documento sea la que dice qué es;
  2. «dónde corre: con qué» (`ailab.runsIn.<runsIn>` y `poweredBy[lang]`);
  3. los pasos del recorrido;
  4. cada decisión: «decisión. porqué sacrificio», como las decisiones de los casos.
- **Palabras clave:** el id, el nombre del tema (`ailab.theme.<tema>`) y el motor. Sin términos genéricos como «AI Lab» o
  «laboratorio»: 25 documentos con ellos le ganaban al comando «Abrir el AI Lab» de la paleta.
- **URL:** `/{lang}/ai-lab#lab-<id en minúsculas>`.

### El documento de una página nueva

| Id | Ruta | Título | Texto | Palabras clave |
|---|---|---|---|---|
| `page:engineering` | `/ingenieria` | `engineering.title` | `engineering.meta.description`, `engineering.lead` | Las 7 secciones del tablero y términos fijos |
| `page:how-its-built` | `/asi-se-construye` | `fabrica.title` | `fabrica.meta.description`, `fabrica.lead` | Las 7 secciones de la página y términos fijos |
| `page:mcp` | `/mcp` | `mcp.meta.title` | `mcp.meta.description`, `mcp.lead` | Términos fijos |
| `page:route` | `/ai-lab/ruta` | `route.meta.title` | `route.meta.description`, `route.intro` | Términos fijos |
| `page:code-tour` | `/ai-lab/codigo` | `ailab.codeTour.meta.title` | `ailab.codeTour.meta.description` | Términos fijos |
| `page:evals` | `/ai-lab/evals` | `evalsCopy.title` | `evalsCopy.description`, `evalsCopy.intro` | Términos fijos |

Los términos fijos son palabras clave bilingües, sin tildes, como las de `PAGE_KEYWORDS`.

### El mapa de Mini Cherced

```
# Páginas
- (las 8 de siempre)
- AI Lab: /es/ai-lab, Synergos: /es/synergos, Catálogo del blog: /es/blog/catalog
- Tablero de ingeniería: /es/ingenieria
- … (las 6 páginas nuevas)
…
# Experimentos del AI Lab
Página: /es/ai-lab. Cada tarjeta se abre con /es/ai-lab#lab-<id en minúsculas>. Aquí van solo su id y su título: antes de contar qué hace una, cómo corre o qué se decidió en ella, búscala con buscar_en_el_sitio.
- V5 Habla con mi portafolio
- …
```

### El simulador

- `simulatorQuery(question)` pliega la pregunta como el buscador y quita las palabras de relleno de los dos
  idiomas (qué, cómo, es, el, de, cuéntame, llévame, what, how, is, the, tell, show…). Si no queda nada, devuelve la
  pregunta.
- `simulatorReply`: si el primer resultado es una tarjeta (`/ai-lab#lab-` en la ruta), responde con su título, «es un
  experimento del AI Lab», la primera frase de su texto y la oferta de llevarlo; con «llévame», la abre.

### La paleta

- `groupOf`: un documento `lab:` va a «Proyectos». En «Páginas», el «Simulador de sagas» ganaba en «saga» y ponía las
  páginas primero, sin habilidad ni caso entre las 3 primeras opciones (SC-404 de la 004).
- La lista de la paleta vacía deja fuera las páginas de `SITE_PAGE_IDS`; las tarjetas ya quedan fuera por su grupo.

### La A6

- `evidenceDocs(index)` en `catalog.ts`: los documentos indexables sin tarjetas ni páginas nuevas. Lo usan
  `evidenceCatalog` y `simulateMatch`.

## Decisiones de diseño

| Decisión | Por qué | Qué se sacrifica |
|---|---|---|
| Las tarjetas son documentos de tipo `section` y no un tipo nuevo | El tipo está en los esquemas del MCP, en sus textos y en las etiquetas de la A5: un tipo nuevo toca cinco archivos compartidos | El MCP las llama «sección», no «experimento» |
| Una sola URL por tarjeta: el ancla en la página del AI Lab | Es lo que ya usan la ruta, las estaciones y los botones «siguiente» | Una tarjeta no tiene página propia que compartir |
| El texto de la tarjeta empieza por el resumen | La caja de cristal y el simulador muestran la primera frase | El recorrido y las decisiones quedan al final del fragmento |
| La paleta vacía no cambia | El pedido pide no cambiar su diseño, y 31 entradas más alargarían la lista inicial | Las páginas nuevas solo aparecen al escribir |
| La A6 filtra las dos familias | Su prompt viaja en cada uso y crecería cerca de la mitad; el autor no lo pidió | La A6 no usa las tarjetas como evidencia hasta que el autor lo decida |
| El margen se cuenta con la línea de tarjeta más larga y para el autor | Es el peor caso real: el autor tiene el bloque de bienvenida más largo | Menos holgura que contar con el promedio |
| El simulador limpia la pregunta en su propio módulo, y `AgentStage` solo cambia el argumento | El modelo busca con palabras clave; la herramienta sigue igual para el modelo | Una lista de palabras de relleno que mantener |

## Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Una tarjeta gana a un caso o a una página en una búsqueda de siempre | Medio | Las pruebas de búsqueda de siempre (l5, p6, x2, mcp) corren con el índice nuevo; se ajustan solo si el cambio es correcto |
| El índice de la paleta pesa más | Bajo | Se baja al abrir la paleta; se mide y se escribe |
| El build tarda más por los vectores de la A5 | Bajo | 31 pasajes más por idioma con el tope de siempre; el integrador compara el tiempo de la ruta de vectores en el log del build |
| El ancla de la tarjeta cambia en `LabCard` | Medio | Una prueba compara `labCardUrl` con `labCardId` |
| Una tarjeta nueva no cabe en el margen | Bajo | La prueba del tope falla con el largo medido y lo que falta |
| El texto del recorrido por el código cambia al pasarlo a i18n | Bajo | Se copia letra por letra; la prueba de i18n lo exige en los dos idiomas |

## Validación

- `npx vitest run tests/unit/search tests/unit/agent tests/unit/mcp`, más las pruebas de cada lector del índice y de cada
  archivo compartido: `tests/unit/l5`, `tests/unit/p6`, `tests/unit/x0`, `tests/unit/x2`, `tests/unit/match`,
  `tests/unit/r3`, `tests/unit/route`, `tests/unit/s1`, `tests/unit/pc3`, `tests/unit/pc4`, `tests/unit/cv2` y
  `tests/unit/p7`.
- `npm run lint` y `npm run typecheck`.
- `npx playwright test tests/e2e/buscador.spec.ts tests/e2e/p6/palette.spec.ts tests/e2e/l5/experience.spec.ts` en
  `desktop-chromium` y `no-js`, contra `next dev --webpack` en el puerto 3157.
- Prueba de humo en `next dev --webpack` en el puerto 3157, sin llaves: «¿qué es Cotejo?» llega a la tarjeta, con
  capturas del celular en Chromium y WebKit.
- `node scripts/check-private-names.mjs --base 041-base-ola6 --list …` con el diff en cero.

## Seguimiento de complejidad

Sin violaciones de la constitución.
