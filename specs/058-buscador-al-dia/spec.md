# 058 — El buscador y Mini Cherced al día

Pedido del autor, 2 de diciembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 6, línea L17). Para el
visitante que busca algo del sitio y no sabe dónde está, para el cliente de IA que se conecta al MCP público
([044](../044-mcp-publico-del-portafolio/spec.md)) y para Mini Cherced, que se quedaba sin aire. Sin tarjeta nueva en
el AI Lab y sin tocar su catálogo.

Estado final: aprobada por el autor el 10 de diciembre de 2026, con sus preguntas abiertas en su valor por defecto,
salvo P-5804, que cambia: las tarjetas y las páginas nuevas sí cuentan como evidencia en la A6.

Estado: provisional, 2 de diciembre de 2026. Se construye con las preguntas abiertas en su valor por defecto, y el autor
la confirma, la cambia o la tumba al revisarla ([aprobacion.md](../041-pruebame-en-vivo/aprobacion.md), ola 6).

## Qué hace

El índice del sitio es uno solo y lo usan tres consumidores:
- la paleta de búsqueda;
- `buscar_en_el_sitio`, la herramienta de Mini Cherced;
- `search_portfolio`, del MCP público.

Ese índice no conoce los 25 experimentos del AI Lab, ni las páginas que llegaron después de él: el tablero de
ingeniería, «Así se construye», el MCP, la ruta de 10 minutos, el recorrido por el código y las evals de Mini Cherced.
Esta spec los suma, en español y en inglés, con enlaces que existen.

Mientras tanto, Mini Cherced lleva en su instrucción un resumen de cada tarjeta. Con 25 tarjetas la instrucción pasa
su tope: en español pierde 3 de sus 10 ejemplos de identidad, y en inglés 1. Como el buscador ya conoce los
experimentos, su mapa se aligera: lista el id y el título de cada tarjeta y le pide buscar el detalle. Así la
instrucción vuelve a caber entera, con margen para unas 10 tarjetas más, sin subir el tope.

El simulador de Mini Cherced, el que corre sin llaves, busca como lo haría el modelo: con las palabras que importan
de la pregunta. Si encuentra una tarjeta del AI Lab, la presenta como experimento y ofrece llevar al visitante.

## Qué prueba en la entrevista

- **Prueba 1, agentes que funcionan:** un agente con un mapa corto y una herramienta de búsqueda, en lugar de un prompt
  que crece con cada tarjeta. Es el patrón de «poco contexto fijo y recuperación cuando hace falta», con el tope del
  prompt medido por una prueba.
- **Prueba 3, código de calidad:** un solo índice, derivado del contenido, con tres consumidores que lo leen igual. Una
  tarjeta nueva entra sola al buscador, a la paleta y al MCP.
- **Públicos:**
  - el AI Engineer, que pregunta cómo se controla el tamaño del contexto de un agente;
  - el visitante y el cliente de IA, que encuentran lo que buscan con la fuente.

## Historias de usuario

### H1 — Mini Cherced conoce el AI Lab sin pasarse del tope (P1)

Un visitante le pregunta a Mini Cherced por un experimento. Su mapa trae el id y el título de cada tarjeta, y una línea
que le dice que busque el detalle. Mini Cherced busca, encuentra la tarjeta y responde con lo que dice. Su instrucción
cabe entera: persona, identidad con sus 10 ejemplos, historia y mapa.

**Por qué esta prioridad:** hoy Mini Cherced pierde ejemplos de su identidad, en silencio, cada vez que el AI Lab crece.
Es el problema que motiva la spec.

**Prueba independiente:** la instrucción completa, en ES y EN y para cada tipo de visitante, mide menos que el tope
menos el margen, y trae los 10 ejemplos, los 25 ids y la línea de buscar.

**Escenarios:**

1. **Dado** el mapa de Mini Cherced, **cuando** se arma su instrucción en español o en inglés, **entonces** trae los 10
   ejemplos de identidad, la persona, la historia, el mapa entero y la regla de buscar antes de dar un detalle.
2. **Dado** la sección de experimentos del mapa, **cuando** se lee, **entonces** cada tarjeta aparece con su id y su
   título, sin resumen, y una línea dice cómo se abre una tarjeta y que el detalle se busca con `buscar_en_el_sitio`.
3. **Dado** que el autor abre Mini Cherced con su sesión, que suma el bloque de bienvenida más largo, **cuando** se arma
   su instrucción, **entonces** también trae los 10 ejemplos y deja el margen.
4. **Dado** «¿qué es Cotejo?», **cuando** Mini Cherced busca «Cotejo», **entonces** el primer resultado es la tarjeta
   A11, con su resumen, dónde corre, su recorrido y sus decisiones, y su ruta `/es/ai-lab#lab-a11`.

### H2 — La búsqueda del sitio encuentra los experimentos y las páginas nuevas (P1)

El índice suma un documento por tarjeta del AI Lab y uno por página nueva, en los dos idiomas. Los tres consumidores lo
reciben sin cambiar cómo buscan.

**Por qué esta prioridad:** es la base de las otras tres historias. Sin documentos, no hay nada que encontrar.

**Prueba independiente:** el índice de cada idioma trae las 25 tarjetas del catálogo y las 6 páginas, y cada URL lleva
a una página o a una tarjeta que existen.

**Escenarios:**

1. **Dado** el catálogo del AI Lab, **cuando** se arma el índice, **entonces** hay un documento por tarjeta, con su
   título, su resumen, dónde corre, su recorrido y sus decisiones, y su URL apunta al ancla de la tarjeta.
2. **Dado** una página nueva, **cuando** se arma el índice, **entonces** su documento trae el título y la descripción
   de la propia página, y su URL es la de su ruta en el idioma del índice.
3. **Dado** un cliente MCP que llama `search_portfolio` con «Cotejo», **cuando** recibe los resultados, **entonces** la
   tarjeta A11 viene con enlace absoluto a una ruta del sitio que existe y aparece entre sus fuentes.
4. **Dado** «¿Encajo en tu vacante?» (A6), que también lee el índice, **cuando** arma su catálogo de evidencia,
   **entonces** el catálogo trae también las tarjetas y las páginas nuevas, y su costo típico sube con él (P-5804,
   decidido por el autor el 10 de diciembre de 2026).

### H3 — La paleta los encuentra, sin cambiar su diseño (P2)

El visitante abre la paleta y escribe «Cotejo», «pizarra», «escalera de costo» o «así se construye». La tarjeta aparece
en el grupo «Proyectos» y la página en «Páginas», y al elegirla lo lleva ahí.

**Por qué esta prioridad:** es la puerta más usada del índice, pero la paleta ya funciona; esto la completa.

**Prueba independiente:** con el índice real, la primera opción de la paleta para cada una de esas búsquedas es la
esperada, y la paleta vacía muestra lo mismo que antes.

**Escenarios:**

1. **Dado** la paleta abierta, **cuando** escribe «pizarra», **entonces** la primera opción es «Pizarra multiagente: el
   409 a la vista» y, con Enter, va a `/es/ai-lab#lab-a14`.
2. **Dado** la paleta abierta, **cuando** escribe «así se construye», **entonces** la primera opción es la página «Así
   se construye».
3. **Dado** la paleta abierta y sin escribir nada, **cuando** mira la lista, **entonces** ve las mismas páginas y
   acciones que antes, sin las 25 tarjetas ni las páginas nuevas.

### H4 — La demo sin llave muestra el camino (P2)

Sin llaves, Mini Cherced corre en su simulador. El visitante pregunta «¿qué es Cotejo?». El simulador llama a
`buscar_en_el_sitio` con «cotejo», como lo haría el modelo, y la traza muestra la llamada y sus resultados. La
respuesta dice que Cotejo es un experimento del AI Lab, da su resumen y ofrece llevarlo a la tarjeta.

**Por qué esta prioridad:** el entrevistador que no tiene llave ve igual cómo el agente busca antes de responder.

**Prueba independiente:** con el simulador y el índice real, una pregunta sobre un experimento produce una búsqueda con
sus palabras clave, y la respuesta nombra la tarjeta.

**Escenarios:**

1. **Dado** el simulador, **cuando** el visitante escribe «¿qué es Cotejo?», **entonces** la búsqueda va con «cotejo»,
   el primer resultado es la tarjeta A11 y la respuesta dice que es un experimento del AI Lab, con su resumen.
2. **Dado** el simulador, **cuando** el visitante escribe «llévame a la pizarra multiagente», **entonces** el simulador
   abre `/es/ai-lab#lab-a14`.
3. **Dado** una pregunta hecha solo de palabras de relleno, **cuando** el simulador busca, **entonces** busca con la
   pregunta tal cual, como hoy.

## Casos límite

- **Una tarjeta nueva en el catálogo:** entra sola al índice y al mapa, con una línea más. La prueba del tope avisa si el
  margen ya no alcanza.
- **Una tarjeta que se retira del catálogo:** sale sola del índice y del mapa.
- **Palabras que comparten una tarjeta y un caso** (Despacho está en la A4, en la O1 y en servicios): manda el puntaje
  del buscador; el título pesa más que el texto.
- **Títulos con símbolos** («Texto → voz», «Subtítulos en vivo español ↔ inglés»): el buscador los parte en palabras y
  los símbolos no cuentan.
- **«Cotejo» aparece también en la página «Así se construye»**, que tiene una sección de Cotejo: las dos salen; la
  tarjeta va primero porque lo trae en el título.
- **Una pregunta al simulador que activa otra intención** («¿qué es el MCP del portafolio?» cae en «proyectos» por la
  palabra «portafolio»): se queda como hoy. Las intenciones fijas no cambian en esta línea.
- **El autor abre Mini Cherced en modo entrevista o una visita con su bienvenida propia:** el tope crece con ese bloque,
  como hoy, así que el margen medido no cambia.
- **El índice de la paleta se descarga más pesado:** el aumento se mide y se escribe en «Cómo quedó».

## Requisitos

- **FR-5801** El índice del sitio trae un documento por cada tarjeta del catálogo del AI Lab, en español y en inglés,
  con un id estable que no choca con los demás documentos.
- **FR-5802** El documento de una tarjeta lleva:
  - su título;
  - un texto con su resumen, dónde corre y con qué, los pasos de su recorrido y sus decisiones con el porqué y lo que
    se sacrifica;
  - palabras clave con su id, «AI Lab», su tema y su motor;
  - la URL `/{lang}/ai-lab#lab-<id en minúsculas>`, que es el ancla de la tarjeta en la página.
- **FR-5803** El índice trae un documento de página por cada página nueva, en los dos idiomas: el tablero de
  ingeniería, «Así se construye», el MCP público, la ruta de 10 minutos, el recorrido por el código y las evals de Mini
  Cherced. Su título y su texto salen de los textos de la propia página: título, descripción, introducción y títulos de
  sus secciones.
- **FR-5804** Ningún texto de un documento nuevo se escribe dos veces: sale del catálogo, de los diccionarios de i18n o
  del módulo de textos de la página. Si una página guarda su texto dentro de su componente, el texto pasa a i18n.
- **FR-5805** Los documentos nuevos se derivan del catálogo y de la lista de páginas: sumar o quitar una tarjeta cambia
  el índice sin tocar el código de búsqueda.
- **FR-5806** Los documentos nuevos usan los tipos que ya existen (página y sección). El contrato del índice y su
  versión no cambian.
- **FR-5807** Los vectores de significado que la A5 arma en el build incluyen los documentos nuevos con el mismo tope
  por pasaje. El aumento de documentos por idioma se mide y se escribe en la spec.
- **FR-5808** La sección de experimentos del mapa de Mini Cherced lista solo el id y el título de cada tarjeta, más una
  línea con la ruta del AI Lab, cómo se abre una tarjeta y la orden de buscar el detalle con `buscar_en_el_sitio`.
- **FR-5809** La sección de páginas del mapa suma las páginas nuevas, cada una con su título y su ruta.
- **FR-5810** La instrucción completa de Mini Cherced cabe en `KNOWLEDGE_MAX_CHARS` sin subirlo, con sus 10 ejemplos de
  identidad, en español y en inglés, para el visitante anónimo, para una cuenta con el nombre más largo permitido y para
  el autor.
- **FR-5811** Entre el largo de esa instrucción y el tope queda un margen de al menos 10 tarjetas más, contadas con el
  largo de la línea de tarjeta más larga del mapa (P-5806). Una prueba lo mide.
- **FR-5812** No se quitan ni se recortan la persona, la identidad, la historia, el resto del mapa ni la regla de buscar
  antes de dar un detalle y de no inventar.
- **FR-5813** `buscar_en_el_sitio` devuelve las tarjetas y las páginas nuevas, y `abrir_pagina` y `mostrar_fuente`
  aceptan sus rutas, con el ancla de la tarjeta.
- **FR-5814** El simulador busca con las palabras que importan de la pregunta, sin las de relleno, en los dos idiomas.
  Si no queda ninguna, busca con la pregunta tal cual. La traza muestra la consulta y sus resultados.
- **FR-5815** Si el primer resultado del simulador es una tarjeta del AI Lab, la respuesta dice que es un experimento
  del AI Lab, da la primera frase de su resumen y ofrece llevar al visitante. Si el visitante pidió ir, abre la
  tarjeta.
- **FR-5816** El simulador sigue diciendo que es el simulador, y nada de esta spec llama a un modelo.
- **FR-5817** `search_portfolio`, `search` y `fetch` del MCP público devuelven las tarjetas y las páginas nuevas, con
  enlaces absolutos a rutas del sitio que existen. La descripción de `search_portfolio` nombra los experimentos del AI
  Lab.
- **FR-5818** La paleta encuentra las tarjetas en el grupo «Proyectos» y las páginas nuevas en «Páginas». La paleta
  vacía, sus grupos, sus estilos y sus textos no cambian, y «saga», «Angular» y «Synergos» siguen dejando una habilidad
  o un proyecto entre las 3 primeras opciones (SC-404 de la 004).
- **FR-5819** El catálogo de evidencia de «¿Encajo en tu vacante?» (A6), con Gemini y con su simulador, incluye los
  documentos nuevos, y `TYPICAL_USE.A6` refleja el catálogo más grande (P-5804, cambiada el 10 de diciembre de 2026;
  antes decía que no los incluía).
- **FR-5820** Los demás lectores del índice (la caja de cristal de la A5, el asistente local de la paleta y las
  capacidades de WebMCP) reciben los documentos nuevos sin cambios en su código.
- **FR-5821** Cada URL de un documento nuevo lleva a algo que existe: una página del sitio en su idioma, o una tarjeta
  del catálogo con el mismo ancla que pinta su componente.

## Entidades clave

- **Documento de tarjeta:** id `lab:<id>`, tipo sección, título, texto, palabras clave y URL con el ancla de la tarjeta.
- **Documento de página nueva:** id `page:<id>`, tipo página, título, texto, palabras clave y URL de la página.
- **Página del sitio (en los hechos del índice):** id, título y URL de cada página nueva, para el mapa de Mini Cherced.
- **Mapa de Mini Cherced:** páginas, perfil, carrera, servicios, proyectos, posts, experimentos (id y título),
  Synergos, habilidades, idiomas y contacto.
- **Margen del tope:** lo que queda entre la instrucción completa del peor visitante y `KNOWLEDGE_MAX_CHARS`.

## Criterios de éxito

- **SC-5801** El índice trae 25 de 25 tarjetas y 6 de 6 páginas nuevas, en español y en inglés.
- **SC-5802** El 100 % de las URLs de los documentos nuevos lleva a una página o a una tarjeta que existen.
- **SC-5803** La instrucción trae 10 de 10 ejemplos de identidad en español y en inglés, para los tres visitantes.
- **SC-5804** El margen medido alcanza para al menos 10 tarjetas más, y su valor queda escrito en «Cómo quedó».
- **SC-5805** «Cotejo», «pizarra», «escalera de costo» y «así se construye» dan la tarjeta o la página esperada como
  primera opción en la paleta y como primer resultado de `buscar_en_el_sitio`. En inglés, «Cotejo», «whiteboard»,
  «cost ladder» y «how it is built».
- **SC-5806** Con el simulador, «¿qué es Cotejo?» busca «cotejo» y la respuesta nombra la tarjeta A11, en las pruebas y
  en `next dev` sin llaves.
- **SC-5807** La prueba de fuentes del MCP pasa: toda fuente de `search_portfolio` es del sitio y existe.
- **SC-5808** Los ids del catálogo de evidencia de la A6 son los mismos antes y después de esta spec.
- **SC-5809** El e2e de la paleta pasa en `desktop-chromium` y en `no-js`.
- **SC-5810** Ninguna prueba llama a una API real.

## Incluye

- Un documento por tarjeta del AI Lab y por cada una de las 6 páginas nuevas, en los dos idiomas.
- El mapa de Mini Cherced aligerado y las páginas nuevas en su lista de páginas.
- La prueba del tope con los 10 ejemplos y el margen medido, para los tres visitantes.
- El simulador que busca con palabras clave y presenta las tarjetas.
- La descripción de `search_portfolio` al día.
- La regla de la paleta para agrupar las tarjetas y dejar igual su lista inicial.
- El texto del recorrido por el código en i18n, para que su documento lo lea de ahí.
- La A6 con su catálogo de evidencia de siempre.

## No incluye

- Subir `KNOWLEDGE_MAX_CHARS`.
- Cambiar el catálogo del AI Lab, sus tarjetas o sus textos.
- Un tipo de documento nuevo, un grupo nuevo en la paleta o cambios en su diseño.
- Un documento propio para la página del AI Lab: la paleta ya la tiene como comando y las tarjetas la cubren (P-5803).
- Un documento por cada spec de `/ingenieria/<número>` (P-5805).
- Búsqueda semántica en la paleta, en Mini Cherced o en el MCP: siguen con la búsqueda léxica.
- Cambiar las intenciones fijas del simulador ni su voz.
- Correr las evals de Mini Cherced ni ninguna batería: las corre el autor.
- La estación de la ruta: esta spec no tiene una.

## Costo y topes

Nada de esta spec llama a un modelo. La instrucción de Mini Cherced se acorta, así que cada sesión con Gemini Live lleva
unos cientos de tokens menos de instrucción; «Cómo quedó» trae lo medido. La A6 no cambia (FR-5819). El MCP no gasta.

## Estación en la ruta de 10 minutos

No cambia. El integrador puede sumar a la estación de Mini Cherced una pregunta sobre una tarjeta, si le sirve.

## Supuestos

- El catálogo del AI Lab (`labCatalog`) es la fuente de las tarjetas, y el ancla de cada tarjeta es `lab-<id en
  minúsculas>`, como la pinta su componente.
- Las páginas nuevas existen en los dos idiomas y sus textos están en i18n o en un módulo de textos, salvo el recorrido
  por el código, que guarda su título y su descripción en la página.
- La búsqueda del sitio (MiniSearch, con el título pesando 4, las palabras clave 2 y el texto 1) ordena bien documentos
  más largos que los de hoy.
- La paleta descarga el índice completo solo cuando se abre, así que un índice más pesado no afecta la primera carga.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-5801 | ¿Qué tipo de documento es una tarjeta? | Sección de la página del AI Lab, con id `lab:<id>`. No se crea un tipo nuevo, para no tocar los esquemas del MCP ni las etiquetas de la A5. En la paleta cae en «Proyectos»: en «Páginas», el «Simulador de sagas» le ganaba a la habilidad y al caso en «saga» y rompía el SC-404 de la 004 |
| P-5802 | ¿Las tarjetas y las páginas nuevas aparecen en la paleta vacía? | No: la paleta vacía sigue igual y se encuentran al escribir |
| P-5803 | ¿La página del AI Lab tiene su propio documento? | No: la paleta ya la tiene como comando y un documento la duplicaría |
| P-5804 | ¿Las tarjetas y las páginas nuevas cuentan como evidencia en la A6? | Sí, decidido por el autor el 10 de diciembre de 2026: «Sí, que cuenten». Antes era «no en esta línea» |
| P-5805 | ¿Cada spec del tablero de ingeniería entra al índice? | No: son más de 50 y el tablero ya las lista |
| P-5806 | ¿Cómo se cuenta el margen de 10 tarjetas? | Con la línea de tarjeta más larga del mapa, para el peor visitante (el autor) |
| P-5807 | ¿El simulador abre la tarjeta sin que se lo pidan? | No: la ofrece, y la abre solo si el visitante pidió ir, como hace hoy con las demás páginas |

## Cómo quedó (3 de diciembre de 2026)

Construida por la línea L17 en la rama `lane/058-buscador`, desde la etiqueta `041-base-ola6`, con las preguntas
abiertas en su valor por defecto. La Fase 0 va en siete commits `base(058):` aparte:
1. el texto del recorrido por el código en i18n;
2. el catálogo de evidencia de la A6;
3. la paleta;
4. `mostrar_fuente`;
5. la prueba de enlaces del asistente local;
6. el simulador en `AgentStage`;
7. las tarjetas en «Proyectos» de la paleta, que corrige el tercero después del e2e de la 004.

La cuarta, la quinta y la séptima no estaban en el plan y salieron al construir. Antes de las enmiendas va un commit
con solo los predicados de `lib/search/pages.ts`, que ellas importan, para que cada commit quede en verde.

**El índice.** `buildSearchIndex` suma 31 documentos por idioma: pasa de 99 a 130.
- **Las 25 tarjetas** (`lab:<id>`, tipo sección). Llevan título; texto con el resumen, «dónde corre: con qué», los
  pasos del recorrido y cada decisión con su porqué y su sacrificio; palabras clave con el id, el tema y el motor; y la
  URL `/{lang}/ai-lab#lab-<id>`. Una prueba compara esa URL con `labCardId` de `LabCard`.
- **Las 6 páginas** (`page:<id>`, tipo página). El título es el de su metadata; el texto, su descripción y su
  introducción; las palabras clave, los títulos de sus secciones y términos fijos bilingües. El recorrido por el código
  guardaba su título y su descripción en la página: pasaron a `ailab.codeTour.meta.*` con el mismo texto.
- **Los hechos** suman `sitePages`.

El contrato y su versión (2) no cambian. Las tarjetas no llevan «AI Lab» ni «laboratorio» en sus palabras clave: con
25 documentos así, «laboratorio» dejaba de llevar al comando «Abrir el AI Lab» de la paleta, y una prueba de la A-703
lo cuidaba.

**Lo que pesa.** El JSON de `/api/search-index/{lang}` pasa de 107.767 a 147.318 caracteres en español (de 29,7 a
46,3 kB con gzip) y de 105.876 a 145.578 en inglés (de 28,8 a 44,9 kB). La paleta lo baja solo al abrirse.

**Los vectores de la A5.** `buildMeaningVectors` embebe 130 pasajes por idioma en lugar de 99 (+31 %). Cada pasaje
conserva el tope de 1.600 caracteres; los 31 nuevos promedian unos 1.080 y los más largos llegan al tope. El
tiempo de esa ruta en el build crece en la misma proporción, como mucho. No se midió en segundos: el modelo no está en
la caché de la línea y bajarlo no era parte del pedido (pendiente del integrador).

**Mini Cherced.** La sección de experimentos pasa de 2.820 a 970 caracteres: una línea con la ruta, el ancla y la orden
de buscar, y las 25 tarjetas por id y título. La lista de páginas suma las 6 nuevas (de 273 a 524 caracteres).
`KNOWLEDGE_MAX_CHARS` sigue en 36.000. Medido con la instrucción completa, sin tope:

| Visitante | ES antes | ES ahora | Margen ES | EN antes | EN ahora | Margen EN |
|---|---|---|---|---|---|---|
| Anónimo | 36.371 | 34.772 | 1.228 | 36.122 | 34.525 | 1.475 |
| Cuenta (nombre de 40 letras) | 36.281 | 34.682 | 1.318 | 36.032 | 34.435 | 1.565 |
| Autor | 37.047 | 35.448 | 552 | 36.828 | 35.231 | 769 |

Antes, el visitante anónimo perdía 3 de sus 10 ejemplos en español y 1 en inglés, y el autor perdía más. Ahora entran
los 10 en los dos idiomas para los tres visitantes. Con la línea de tarjeta más larga (48 caracteres en español y 60 en
inglés, con su salto), el peor caso (el autor) deja sitio para 11 tarjetas más en español y 12 en inglés; con la línea
promedio (unos 29), para 18 y 26. Para el visitante anónimo son 25 y 24 con la más larga. La prueba exige el margen de
10 tarjetas de la línea más larga para los tres visitantes: si una tarjeta nueva lo rompe, falla con el largo medido.

La instrucción que viaja a Gemini Live para el visitante anónimo pasa de 35.915 a 34.772 caracteres en español y de
35.969 a 34.525 en inglés, ahora con los 10 ejemplos: unos 300 a 400 tokens menos por sesión. El costo declarado de la
V5 en la 056 no se tocó.

**`mostrar_fuente`.** `sourceTitle` buscaba la fuente por la ruta sin ancla, así que cualquier `/ai-lab#lab-…` tomaba el
título de la primera tarjeta del índice. Ahora busca primero la ruta exacta, si es de un solo documento, y después la
página sin ancla. Las anclas compartidas, como las de los lóbulos, siguen dando el título de su página, y `/ai-lab` sin
ancla sigue dando la ruta.

**El simulador.** `simulatorQuery` pliega la pregunta como el buscador y quita las palabras de relleno de los dos
idiomas. «¿qué es Cotejo?» busca «cotejo»; «Llévame a la pizarra multiagente», «pizarra multiagente». Si el primer
resultado es una tarjeta, responde «"Cotejo: revisor de specs" es un experimento del AI Lab.», la primera frase del
resumen y «¿Te llevo a su tarjeta?». Con «llévame», abre la tarjeta.

**El MCP.** `search_portfolio`, `search` y `fetch` devuelven tarjetas y páginas sin cambiar sus esquemas; las tarjetas
salen con tipo `section`. La descripción de `search_portfolio` nombra los experimentos del AI Lab.

**La paleta.** Las tarjetas caen en «Proyectos» y las páginas nuevas, que ya eran de tipo página, en «Páginas». El plan
decía «Páginas» para las tarjetas, pero el e2e de la 004 lo tumbó: en «saga», el «Simulador de sagas» quedaba primero,
la paleta pone primero el grupo de la primera opción, y las 3 primeras eran páginas, sin la habilidad ni el caso que
pide su SC-404. Bajarle el peso a las tarjetas no servía: con 0,5 la habilidad volvía a ganar, pero «escalera de costo»
perdía contra un caso que solo comparte «costo». En «Proyectos», «saga» deja la tarjeta y el caso de Synergos arriba, y
las cuatro búsquedas del pedido siguen dando la tarjeta o la página primero. La paleta vacía deja fuera las páginas
nuevas (las tarjetas ya quedan fuera por su grupo), así que muestra lo mismo que antes; una prueba lo compara con el
índice de antes. Sin grupos, estilos ni textos nuevos.

**La A6.** `evidenceDocs` deja fuera las dos familias en el catálogo que va a Gemini y en el simulador. Una prueba
compara el texto del prompt y el resultado del simulador con los del índice de antes: son iguales.

**Los demás lectores.** La caja de cristal de la A5, el asistente local de la paleta y `search_portfolio` de WebMCP
reciben las tarjetas sin cambios de código. El asistente local ahora responde «what is Cotejo» con la tarjeta (antes
decía que no podía hablar de eso). «what do you write about» ya respondía con resultados sueltos (Contacto y
Habilidades) y ahora suma la pizarra y «Crea tu skill»; no tiene una intención de blog en inglés, y eso no cambió.

**Pruebas.**
- Nuevas: `tests/unit/search/{index,consumers,palette}.test.ts`,
  `tests/unit/agent/{knowledge-budget,simulator-lab}.test.ts` y `tests/unit/mcp/tools/search-lab.test.ts`.
- Vitest en cuatro tandas, sin servidor al lado:
  - `search`, `agent` y `mcp`: 34 archivos y 264 pruebas en verde;
  - `l5`, `p6`, `x0` y `x2`: 28 y 336;
  - `match`, `r3`, `route` y `s1`: 21 y 199;
  - `pc3`, `pc4`, `cv2`, `p7`, `evals` y `engineering`: 22 archivos y 228 pruebas. Una de `engineering/tests` se pasó de
    sus 5 s en la tanda y pasó al repetirla sola.
- Después de llevar las tarjetas a «Proyectos», `search`, `x0`, `p6`, `l5` y `s1` otra vez: 30 archivos y 356 pruebas en
  verde.
- Con todo junto y el índice nuevo, dos pruebas que arman el índice dentro de la prueba (`agent/session` y
  `s1/entry-points`) se pasaron de 5 s; solas pasan.
- `npm run lint` y `npm run typecheck` en verde.
- `tests/e2e/buscador.spec.ts` contra `next dev --webpack` en el puerto 3157: 8 en `desktop-chromium` y 1 en `no-js`,
  en verde. La primera corrida, con dos workers, se pasó de tiempo cargando el índice y el AI Lab en dev; con un worker
  y esperas de dev pasó entera.
- El e2e de la paleta (`p6/palette.spec.ts` entero, el bloque de la paleta de `l5/experience.spec.ts` y el propio), en
  `desktop-chromium` y `no-js`, con las tarjetas ya en «Proyectos»: 37 en verde y 37 saltadas (cada prueba corre solo en
  su proyecto). Corrió contra `next dev --webpack` con una configuración temporal, sin commit, que sube la espera de
  `expect` a 30 s, porque en dev el índice tarda en cargar. La primera corrida, con las tarjetas en «Páginas», falló en
  «"saga" deja una habilidad o un proyecto entre los 3 primeros»: de ahí salió el séptimo `base(058):`.
- Ninguna prueba llama a una API real: las del MCP cortan `fetch`, y nada de la línea usa el puerto de modelos.

**Revisión a mano.** En `next dev --webpack` en el puerto 3157, sin llaves y con la base en memoria, con un script de
Playwright y capturas del celular de 390×844 en Chromium y WebKit:
- **Prueba de humo del simulador.** En la tarjeta V5, «Probar», «Conversar» y «¿qué es Cotejo?». Mini Cherced responde
  «"Cotejo: revisor de specs" es un experimento del AI Lab.», la primera frase del resumen y «¿Te llevo a su
  tarjeta?», con «Cómo pensó (2)» abajo: el saludo y la búsqueda. La traza enlaza la tarjeta (`#lab-a11`). Igual en
  los dos motores.
- **Paleta en el celular.** «pizarra» deja «Pizarra multiagente: el 409 a la vista» primero, en «Proyectos», y «Texto →
  diagrama» después.
- La página no se desplaza a lo ancho, y no sale ningún pedido a Google, Anthropic ni OpenAI.
- En WebKit sin interfaz, la hoja de la paleta se ve con menos desenfoque y un marco gris alrededor de la lista; en
  Chromium se ve como siempre. No toca estilos de esta línea.

**Pendiente del integrador.**
- Revisar los siete commits `base(058):`.
- Medir en el log del build el tiempo de `/api/search-vectors/{lang}` antes y después.
- `/es` no compila en `next dev --webpack`: `components/site/home/Home.module.scss:494` usa
  `:global(:root[data-js]:has([data-cw-home-now]))` sin clase local, y webpack lo rechaza por no ser puro. Es de la 013
  (el inicio de panel a panel), no de esta línea. Mientras tanto, cualquier ruta que se pida después de `/es` da 500 en
  ese servidor. Pasa lo mismo con `:global([data-cw-listen-reading])` en
  `components/blog/post/ListenPlayer.module.scss:73` (de la 005), que se compila al abrir «Sobre mí» o un post.
  Turbopack tampoco sirve aquí: no encuentra `next` a través del junction de `node_modules`. Para correr el e2e de la
  paleta, que empieza en `/es`, se quitaron a mano y sin commit la declaración `scroll-snap-type` del inicio y el bloque
  del lector, y se repusieron al terminar (`git status` limpio). Una salida es llevar esas reglas a una hoja global.
- La 058 no tiene estación, textos de evidencia, README ni sitemap que sumar.

**Pendiente del autor.**
- ~~Confirmar P-5804~~. Hecho el 10 de diciembre (ver abajo).
- ~~Confirmar P-5801, P-5802 y P-5806~~. Confirmadas el 10 de diciembre con su valor por defecto.
- Cuando corra las evals de Mini Cherced, la huella de la instrucción ya es otra; `results.json` sigue vacío, así que el
  tablero no muestra nada viejo.

## Cómo quedó P-5804 (10 de diciembre de 2026)

El autor decidió que las tarjetas y las páginas nuevas sí cuentan como evidencia en la A6.
- `evidenceDocs` (`lib/ai/match/catalog.ts`) ya no filtra las tarjetas ni las páginas. El catálogo pasa de 28.079 a
  41.475 caracteres en español (un 47,7 % más) y de 27.391 a 40.796 en inglés (un 48,9 % más).
- `TYPICAL_USE.A6` sube de 7.000 a 10.400 tokens de entrada, en la misma proporción. El tablero y el panel de gasto lo
  toman de ahí.
- Con la vacante de AI Engineer de la 029, el simulador ahora cita la vitrina de Despacho y Obra, la base de
  conocimiento (K1), los oficios (O1) y el tablero de ingeniería; en inglés, también la arena (A10) y «Navega hablando»
  (V4). Las otras cuatro vacantes no citan nada nuevo.
- Con más documentos, el BM25 reordena un poco la evidencia de las demás vacantes, aunque sus requisitos no cambian.
  Por eso la prueba que pedía el mismo resultado exacto ahora pide los mismos requisitos y solo ids del catálogo
  (`tests/unit/search/consumers.test.ts`). `tests/unit/match/match.test.ts` pide que el catálogo traiga las tarjetas y
  las páginas.
- Pruebas: `tests/unit/match`, `tests/unit/search`, `tests/unit/mcp`, el gasto del tablero y la base de Gemini, en
  verde. Sin gastar API.
