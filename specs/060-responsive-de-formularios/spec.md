# 060 — Formularios que aguantan el celular

Pedido del autor, 10 de diciembre de 2026, después de mostrar el sitio desde su celular. Muchos formularios y campos se
desmaquetaron, sobre todo en el AI Lab (`/{lang}/ai-lab` y sus 25 tarjetas). Es para el entrevistador que abre una demo
en su teléfono y escribe en ella, y para el ingeniero de frontend que pregunta «¿cómo sabes que funciona en un iPhone?».

Estado: provisional, 10 de diciembre de 2026. Se construye con las preguntas abiertas en su valor por defecto, y el autor
la confirma, la cambia o la tumba al revisarla.

## Qué hace

Recorre con un método fijo cada formulario y cada campo del sitio en tres celulares, en vertical y en horizontal, con el
motor del iPhone y el de Android. Anota cada defecto con su captura y lo arregla donde nace: en el `*.module.scss` del
componente o con un atributo en su TSX. No rediseña nada: ni el glass, ni el orden de los campos, ni los textos, ni las
secciones aprobadas. En escritorio, las capturas de antes y de después son iguales.

## Qué prueba en la entrevista

- **Prueba 3, calidad de código:** auditar antes de tocar, arreglar en el componente que falla y demostrar con capturas
  y con un e2e que el escritorio no se movió.
- **Prueba 4, entregar rápido:** las demos del AI Lab se pueden usar desde el teléfono del entrevistador, que es donde
  el autor las muestra.
- **Públicos:** el AI Engineer full-stack que revisa el sitio en su celular y el cliente de consultoría que llena el
  formulario de contacto desde el suyo.

## La auditoría

**Método.** El commit de partida (`23a9b6b`), sin llaves ni base de datos, así que las demos corren en modo simulador y
el panel usa el almacenamiento en memoria. La primera pasada por el AI Lab corrió sobre `next dev --webpack`. El resto
corrió sobre `next build` y `next start`, que es más rápido y da capturas estables: las demás pantallas, las tarjetas
detrás del aviso de Gemini y las capturas de escritorio. Scripts de Playwright, fuera del repo, abren cada pantalla así:
- **Motores:** Chromium con el agente de un Pixel 7 (Android) y WebKit con el de un iPhone 13, los dos táctiles y con
  `isMobile`, DPR 2 y movimiento reducido.
- **Tamaños:** 360×800, 390×844 y 412×915, y los mismos girados: 800×360, 844×390 y 915×412.
- **Red:** todo lo que no es `localhost` se corta, y también los modelos y los motores (`.onnx`, `.wasm`, Pyodide). No
  hay llamadas a APIs reales ni descargas.
- **Pantallas:**
  - cada una de las 25 tarjetas del AI Lab abierta con «Probar», con su diálogo de descarga cuando lo tiene;
  - las mismas tarjetas en un segundo estado: con el ejemplo cargado, con los campos llenos de un texto con palabras y
    URL largas, y después de enviar;
  - contacto, el diálogo de comentarios de un post, «Mi cuenta» antes y después de entrar, la paleta de búsqueda, el
    asistente, el buscador del blog, el MCP, la ruta, las evals, el recorrido por el código, el tablero de ingeniería,
    «Sobre mí» y las siete pantallas del panel `/inbox`.
- **Qué mide**, en el DOM de cada estado y en cada tamaño:
  - desborde horizontal del documento;
  - campos fuera del viewport o más anchos que su contenedor;
  - campos de texto con `font-size` menor a 16 px, que hacen que iOS acerque la página al tocarlos;
  - elementos que se salen de la tarjeta o del viewport, y textos que desbordan o se cortan;
  - botones, campos y casillas con área táctil menor a 44 px;
  - `inputMode`, `enterKeyHint` y `autocomplete` en los campos donde ayudan;
  - elementos `fixed` o `sticky` cerca de los campos.
- **En el código:** `100vh` y otras alturas en `vh` donde hace falta `dvh` o `svh`.

### Lo que encontró

Diecinueve defectos. Los que se ven en local tienen su captura de antes en `capturas/`, recortada y a DPR 1. Cada
arreglo está en «Cómo quedó».

**AI Lab**

| ID | Tarjeta | Qué pasa | Dónde | Causa | Captura |
|---|---|---|---|---|---|
| D-01 | A6 «¿Encajo en tu vacante?» | «Usar una vacante de ejemplo» se sale de la tarjeta y de la pantalla, y la página se mueve 39 px de lado | 360 px (y 9 px a 390), los dos motores | el `white-space: nowrap` del botón compartido: el texto no parte línea | `a6-boton-antes.png` |
| D-02 | A6 | El campo de la vacante tiene fuente de 14 px, y iOS acerca la página al tocarlo | todos los tamaños, los dos motores | `--cw-text-sm` en `.input` | `a6-campo-antes.png` |
| D-03 | V1 | «Cargar Whisper base (int8)» se sale 14 px de la tarjeta | 360 px, los dos motores | el mismo `nowrap` | `v1-boton-antes.png` |
| D-04 | V2 y V3 | El texto y las listas «Voz» y «Velocidad» a 14 px | todos, Chromium; WebKit no tiene voces y no pinta las listas | `.input` y `.textarea` de la voz | `v2-campos-antes.png` |
| D-05 | V4 | El campo de texto a 14 px | todos, los dos motores | `.input` de la voz | `v4-campo-antes.png` |
| D-06 | B1 «Sé el dueño» | El mensaje del cliente a 14 px; Enter lo envía, pero la tecla no lo dice | todos, los dos motores | `.textarea, .input` de la pyme, sin `enterKeyHint` | `b1-campo-antes.png` |
| D-07 | A7 | Las pestañas miden 35 px de alto | todos, los dos motores | `.tab` sin alto mínimo | `a7-pestanas-antes.png` |
| D-08 | A8 | «Usar una captura de ejemplo» se sale y ensancha la zona para soltar la imagen; la página se mueve 17 px | 360 px, los dos motores | el mismo `nowrap`, en `.row` | `a8-boton-antes.png` |
| D-09 | P1 | «Probar con la foto de Camilo» se sale, y con él la zona para soltar y el aviso; la página se mueve 22 px | 360 y 390 px, los dos motores | el mismo `nowrap`, en `.row` | `p1-boton-antes.png` |
| D-10 | V5 | «Llévalo contigo por el sitio» se toca en un área de 21 px de alto | todos | un enlace de una línea | `v5-enlace-antes.png` |
| D-11 | Mini Cherced flotante | El panel mide `78vh` y `72vh` y no sube con el teclado; minimizar y cerrar miden 32 px y quedan a 6 px | en el código | `vh` en lugar de `dvh`; el panel no lee el teclado | — |
| D-12 | Formularios en vivo: A10, A11, A12, K1, el panel del dueño de B1 y el visor de A8 | Sus áreas de texto y listas a 14 px, y 12 px en el visor | en el código: en local, sin llaves ni sesión, no se pintan | `--cw-text-sm` y `--cw-text-xs` en sus `.textarea` y `.select` | — |

A7, A8, A9, P1 y V6 muestran primero el aviso de Gemini, y la primera pasada midió solo el aviso. D-08 salió en la
primera corrida de la e2e, que acepta el aviso. Una segunda pasada con el aviso aceptado midió las cinco: D-08 y D-09
en A8 y P1, y nada en A9 ni en V6.

**Las demás pantallas**

| ID | Pantalla | Qué pasa | Dónde | Causa | Captura |
|---|---|---|---|---|---|
| D-13 | MCP | Los argumentos en JSON a 14 px; las opciones de época miden 36 px de alto | todos, los dos motores | `.field textarea` en monoespaciada pequeña; `.radio` sin alto mínimo | `mcp-campo-antes.png` |
| D-14 | Contacto y comentarios | La casilla del consentimiento, con su etiqueta, mide de 21 a 24 px en contacto y 42 px en comentarios | con el celular de lado (800 a 915 px), los dos motores | el relleno táctil iba en `bp.down(md)`, que no aplica desde 768 px | `contacto-consentimiento-antes.png` |
| D-15 | «Sobre mí», la terminal | El campo mide 38 px dentro de su caja de 44, y tocar el borde de la caja no lo enfoca | de lado, los dos motores | el campo no ocupa el alto de su caja | `terminal-antes.png` |
| D-16 | «Mi cuenta», con sesión | Las opciones de foto miden 40 px de alto | todos, Chromium | `.chip` con `min-height: 40px` | `foto-antes.png` |
| D-17 | «Mi cuenta», ingreso local | «Entrar como esta cuenta» no parte línea, y la página se mueve 34 px | 360 px (y 4 px a 390), solo en `next dev` | en dev el CSS del botón compartido carga después y su `nowrap` gana; en producción no pasa | — |
| D-18 | Panel, borrador del blog | El cuerpo del borrador a 14 px | en el código; el editor solo se abre con un borrador | `--cw-text-sm` en `.field .body` | — |
| D-19 | Panel, gasto | La tabla se sale 15 px de la pantalla y de su tarjeta | 360 px, Chromium | cinco columnas que no caben | `gasto-antes.png` |

**Lo que se mira y no se toca**

- **Resúmenes plegables y filtros:** los `<summary>` de las evals, el tablero de ingeniería, los clientes del MCP y «Mis
  habilidades, en palabras» miden entre 21 y 32 px. Los botones de fuentes de «Sobre mí» miden 36 px con el celular de
  lado. No son formularios y están en secciones aprobadas (P-6007).
- **La barra de secciones del AI Lab:** en WebKit a 360 px empieza 15 px antes del borde. Va de lado a lado a propósito
  (`calc(50% - 50vw)`) y no mueve la página.
- **Falsos positivos de los scripts:**
  - el enlace «AI Lab» del pie: su brillo mide más que el texto;
  - los `input[type=file]` ocultos que abre un botón, en A8, P1 y la foto de «Mi cuenta»;
  - los campos trampa contra spam de contacto y comentarios, fuera de la pantalla a propósito y con `aria-hidden`.
- **El teclado ya ayuda:**
  - contacto trae `autocomplete` (nombre, correo y teléfono) e `inputMode` (correo y teléfono);
  - la paleta usa `enterKeyHint="go"`, el asistente `send`, el buscador del blog `search` y la terminal `enter`.

  A contacto, comentarios y «Mi cuenta» no se les pone `enterKeyHint="next"`: en iOS esa tecla envía el formulario igual,
  y diría algo que no hace.
- **Hojas con teclado:** la paleta, el asistente y las hojas ya restan el teclado de su alto con `--cw-keyboard-inset`.
- **Otras alturas en `vh`:** el `70vh` del recorrido por el código es un bloque de código, no un campo. Quedan también
  el `100vh` de un proyecto a pantalla completa y los márgenes `min(12vh, 120px)` de la paleta y los atajos. Están
  bien.

## Historias de usuario

### H1 — Escribir en una demo del AI Lab desde el celular no mueve la página (P1)

El visitante abre una demo en su iPhone, toca el campo y escribe. La página no se acerca sola, nada se sale de la
tarjeta y los botones de la demo quedan dentro de la pantalla.

**Por qué esta prioridad:** es lo que el autor vio romperse en su demo, y el AI Lab es lo que más se muestra.

**Prueba independiente:** el e2e móvil abre las demos arregladas en WebKit y Chromium y comprueba que no hay desborde,
que los campos caben en el viewport y que su fuente es de 16 px o más.

**Escenarios:**

1. **Dado** una demo del AI Lab abierta en un celular de 360 px, **cuando** el visitante toca un campo de texto,
   **entonces** el campo tiene una fuente de 16 px o más y iOS no acerca la página.
2. **Dado** una demo con un botón de texto largo, **cuando** no cabe en una línea, **entonces** el botón parte su texto
   en dos líneas dentro de la tarjeta.
3. **Dado** una demo con el ejemplo cargado o con su resultado, **cuando** el texto trae una palabra o una URL larga,
   **entonces** el texto se parte y la página no se puede mover de lado.
4. **Dado** el celular girado, **cuando** la demo está abierta, **entonces** se cumple lo mismo.

### H2 — Contacto, comentarios, «Mi cuenta», la paleta y el panel aguantan el celular (P1)

**Por qué esta prioridad:** son los formularios que un visitante o el autor llenan de verdad.

**Prueba independiente:** el mismo e2e cubre las pantallas que se arreglen fuera del AI Lab.

**Escenarios:**

1. **Dado** cualquiera de esas pantallas en los seis tamaños, **cuando** se abre su formulario, **entonces** no hay
   desborde, los campos caben y su fuente es de 16 px o más.
2. **Dado** una hoja con un campo, como la paleta o el asistente, **cuando** sale el teclado, **entonces** la hoja sube
   con él y el campo no queda tapado (ya lo hace hoy; se comprueba y no se toca).

### H3 — El teclado del celular ayuda (P2)

**Escenarios:**

1. **Dado** un campo de correo, teléfono, número o búsqueda, **cuando** el visitante lo toca, **entonces** sale el
   teclado que le corresponde y la tecla de enviar dice lo que hace.
2. **Dado** un campo de nombre o correo de un formulario real, **cuando** el navegador tiene los datos, **entonces** los
   sugiere (`autocomplete`).

### H4 — En escritorio nada cambia (P1)

**Prueba independiente:** capturas de escritorio de las pantallas tocadas, antes y después, que coinciden píxel a
píxel.

## Casos límite

- **Tablet o iPad:** también tiene puntero táctil y hace zoom igual que el iPhone, así que la regla de 16 px aplica con
  `(pointer: coarse)` aunque mida 768 px o más (P-6001).
- **Laptop con pantalla táctil:** su puntero principal es el ratón, así que se ve como escritorio.
- **Teclado abierto en una hoja:** la paleta, el asistente y las hojas ya restan el teclado de su alto con
  `--cw-keyboard-inset`; la auditoría lo revisa y no lo cambia.
- **Una palabra o una URL pegada sin espacios:** se parte donde haga falta.
- **Sin JavaScript:** los formularios que se pintan en el servidor se ven igual que con JavaScript en cuanto a tamaños.
- **Texto grande o zoom del navegador:** los arreglos usan `rem` y no fijan alturas en píxeles.
- **Inglés:** los textos en inglés suelen ser más cortos; el e2e pasa por las dos lenguas en las pantallas que toca.

## Requisitos

- **FR-6001** La auditoría usa el método de arriba: dos motores, seis tamaños, las pantallas de la lista y la red
  cortada fuera de `localhost`.
- **FR-6002** Cada defecto queda en la spec con su pantalla, su tamaño, su motor, su causa y su captura de antes y de
  después en `capturas/`.
- **FR-6003** En pantallas táctiles o de menos de 768 px, cada campo de texto, área de texto y lista desplegable
  editable tiene una fuente calculada de 16 px o más.
- **FR-6004** Ninguna pantalla auditada se desborda de lado, con sus demos y diálogos abiertos, en ningún tamaño.
- **FR-6005** Ningún campo, botón o etiqueta se sale de su tarjeta, de su diálogo o del viewport.
- **FR-6006** Un botón con un texto que no cabe en su contenedor parte su texto en líneas en lugar de salirse. Solo en
  pantallas táctiles o de menos de 768 px.
- **FR-6007** Los botones, campos y casillas de los formularios tienen un área táctil de 44 × 44 px o más en pantallas
  táctiles o de menos de 768 px. Los enlaces dentro de un párrafo quedan fuera, como en la 006.
- **FR-6008** Los campos llevan `inputMode`, `enterKeyHint` y `autocomplete` donde ayudan: correo, teléfono, números,
  búsquedas, nombres y campos que envían con Enter.
- **FR-6009** Lo que ocupa la altura de la pantalla en el celular usa `dvh` o `svh`, no `vh`.
- **FR-6010** En escritorio (1280×800), las capturas de las pantallas tocadas son iguales antes y después, píxel a
  píxel, o cada diferencia queda explicada.
- **FR-6011** Los arreglos van en el `*.module.scss` de cada componente, en modo «pure» (cada selector con una clase
  local), y en atributos de su TSX. Sin dependencias nuevas.
- **FR-6012** `/es` y cada página tocada compilan en `next dev --webpack`.
- **FR-6013** Un e2e móvil, `tests/e2e/responsive-formularios.spec.ts`, cubre los formularios arreglados en WebKit y en
  Chromium: sin desborde, campos dentro del viewport y fuentes de campo de 16 px o más.
- **FR-6014** `lista-celular.md` le da al autor una prueba de 10 minutos en su iPhone y en un Android de gama media:
  qué abrir, qué mirar y qué captura mandar.
- **FR-6015** Ninguna auditoría ni prueba llama a una API real ni descarga modelos.

## Criterios de éxito

- **SC-6001** Cero campos editables con fuente menor a 16 px en las pantallas auditadas, en los dos motores y en
  pantalla táctil.
- **SC-6002** Cero píxeles de desborde horizontal en todos los estados auditados.
- **SC-6003** Cero botones o campos fuera de su tarjeta o del viewport.
- **SC-6004** El 100 % de las capturas de escritorio de antes y después coinciden, o cada diferencia está explicada.
- **SC-6005** El e2e móvil pasa en WebKit y en Chromium.
- **SC-6006** Cero llamadas fuera de `localhost` y cero descargas de modelos en la auditoría y las pruebas.

## Incluye

- La auditoría con su método, sus defectos y sus capturas.
- Los arreglos en los `*.module.scss` y los TSX de los componentes que fallan.
- Una regla compartida para el puntero táctil en `styles/_breakpoints.scss`, si más de un componente la necesita.
- El e2e móvil y un proyecto de Playwright en WebKit solo para ese archivo.
- `lista-celular.md`.

## No incluye

- Rediseñar un formulario, cambiar su orden, sus textos o sus colores (P-6003).
- Cambiar el escritorio.
- Tocar `lib/ai/**`, `content/ailab/**`, `lib/ailab/**`, `specs/041-*`, `specs/00[1-6]-*` o la constitución.
- Probar en un teléfono físico: lo cubre la lista para el autor (P-6005).
- Los enlaces dentro de un párrafo como áreas táctiles (P-6007).
- Correr la suite e2e completa o la exhaustiva.

## Supuestos

- Chromium de Playwright con `hasTouch` y WebKit con el perfil del iPhone 13 responden `(pointer: coarse)` como un
  teléfono real.
- iOS acerca la página al enfocar un campo cuya fuente calculada es menor a 16 px; con 16 px o más no lo hace.
- WebKit de Playwright en Windows no reproduce el zoom de iOS ni el teclado virtual: la auditoría mide la causa (la
  fuente, el ancho), y el teléfono real lo confirma con la lista.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-6001 | ¿La regla de 16 px aplica también en tablets e iPad, con 768 px o más? | Sí, con `(pointer: coarse), (max-width: 767.98px)`, la misma consulta que ya usan los botones pequeños. Un escritorio con ratón no cambia |
| P-6002 | Un botón con texto largo que no cabe, ¿parte su texto o se acorta? | Parte su texto en dos líneas, solo en pantalla táctil o angosta. Los textos no cambian |
| P-6003 | ¿Se aprovecha para rediseñar algún formulario, por ejemplo apilar sus botones? | No: solo se arregla lo que se rompe |
| P-6004 | ¿La auditoría se repite en inglés? | La completa va en español; en inglés se revisan las tarjetas con textos más largos y el e2e pasa por las dos lenguas |
| P-6005 | ¿Se prueba en un teléfono físico? | No en esta línea: WebKit de Playwright no reproduce el zoom ni el teclado de iOS. La lista de 10 minutos lo cubre con el autor |
| P-6006 | ¿El panel `/inbox` entra? | Sí, en local con el almacenamiento en memoria. Es solo del autor, así que se arregla lo mínimo |
| P-6007 | ¿Los enlaces dentro de un párrafo deben medir 44 px? | No: la regla de 44 px es para botones, campos y casillas, como en la 006 (FR-652) |
| P-6008 | ¿Dónde quedan las capturas? | En `capturas/`, recortadas al defecto y a DPR 1, para que pesen poco en el repo público |

## Cómo quedó

Rama `claude/responsive-060-8926e1`, en tres commits: la spec, la auditoría y los arreglos.

**La regla compartida.** `styles/_breakpoints.scss` suma el mixin `bp.touch`. Usa la consulta
`(pointer: coarse), (max-width: 767.98px)`, la misma que ya usaba el botón pequeño. Todos los arreglos de tamaño viven
dentro de ella, así que un escritorio con ratón no ve ningún cambio.

**Defecto por defecto**

| ID | Arreglo | Dónde | Después |
|---|---|---|---|
| D-01, D-03, D-08, D-09 | Los botones de la fila parten su texto: `max-width: 100%`, `white-space: normal` y `text-wrap: balance`, solo en táctil. El botón compartido no cambia, porque también vive en filas que se desplazan de lado | `Match`, `Voice`, `Shot` y `Pixel.module.scss` | `a6-boton`, `v1-boton`, `a8-boton` y `p1-boton` |
| D-02, D-04, D-05, D-06, D-12, D-13, D-18 | `font-size: var(--cw-text-md)` (16 px) en táctil | `Match`, `Voice`, `PymeStage`, `ArenaStage`, `CotejoStage`, `GatesStage`, `KbStage`, `Visor`, `Mcp` y `Editorial.module.scss` | `a6-campo`, `v2-campos`, `v4-campo`, `b1-campo` y `mcp-campo` |
| D-06 | `enterKeyHint="send"` en el mensaje del cliente, y también en el campo de texto de Mini Cherced en vivo | `CustomerChat.tsx`, `AgentStage.tsx` | — |
| D-07 | Las pestañas miden 44 px en táctil | `Write.module.scss` | `a7-pestanas` |
| D-10 | Un `::after` agranda el área del enlace 12 px arriba y abajo, sin mover nada | `Agent.module.scss` | `v5-enlace`: el área mide 46 px |
| D-11 | `dvh` en lugar de `vh`. Con `useKeyboardInset` y `sheetInset`, igual que las hojas, el panel lee el teclado y se apoya encima con `data-cw-keyboard`. Minimizar y cerrar quedan a 12 px, con un área de 44 px cada uno | `GlobalAgent.module.scss`, `GlobalAgent.tsx` | — |
| D-13 | Las opciones de época miden 44 px en táctil | `Mcp.module.scss` | `mcp-campo` |
| D-14 | El relleno táctil del consentimiento pasa de `bp.down(md)` a `bp.touch`, así que también aplica con el celular de lado, y la etiqueta mide al menos 44 px | `ConsentField.module.scss` | `contacto-consentimiento` |
| D-15 | En táctil, el campo cubre toda su caja de 44 px, borde incluido (`align-self: stretch` y `margin-block: -1px`). La caja no cambia | `Brain.module.scss` | `terminal` |
| D-16 | Las opciones de foto miden 44 px en táctil | `Dashboard.module.scss` | `foto` |
| D-17 | La rejilla del ingreso local es `minmax(0, 1fr)` y su botón parte su texto, sin depender del orden del CSS | `Account.module.scss` | — |
| D-19 | En táctil, la tabla se desplaza de lado dentro de su tarjeta | `admin.module.scss` | `gasto` |

Las capturas de después están en `capturas/`, con el mismo nombre y `-despues`.

**La auditoría de después.** Los mismos scripts corrieron sobre el build de producción de la rama, en los dos motores
y los seis tamaños:
- **AI Lab:** A3, A6, A7, B1, O1 y V1 a V5, y con el aviso de Gemini aceptado A7, A8, A9, P1 y V6. Cero desbordes, cero
  campos de menos de 16 px y cero botones fuera de su tarjeta.
- **Las demás pantallas:** cero defectos en contacto, comentarios, «Mi cuenta», la paleta, el asistente, el MCP, «Sobre
  mí» y las siete pantallas del panel.
- **Lo que el script sigue marcando:** el enlace de V5, porque mide la caja del texto (21 px) y no su área táctil, que
  mide 46 px con `elementFromPoint`.

**Escritorio.** 71 capturas a 1280×800 de los dos builds de producción: 63 son idénticas píxel a píxel. Las otras
ocho no cambian por la 060:
- **J1 y J2:** sus lienzos de juego cambian también entre dos corridas del mismo build.
- **MCP, y K1 y O1 abiertas:** solo cambia el puerto del servidor en las URL de ejemplo (3203 contra 3202).
- **La lista de personas del panel:** cambia la hora de la cuenta de prueba.
- **A5, cerrada y abierta:** después de abrir y cerrar 15 tarjetas, el botón fijo del asistente cae a otra altura sobre
  la tarjeta. Capturada sola en cada build, A5 es idéntica.

Después de los últimos ajustes a la terminal y al consentimiento, contacto, comentarios, «Sobre mí» y el ingreso de «Mi
cuenta» se capturaron otra vez con el build final, y siguen idénticos.

Los dos builds se compilaron con webpack, cada uno desde su propio worktree. `next.config.ts` arma los `loadPaths` de
Sass con `process.cwd()`. Si el build corre desde otro directorio, lee los `styles/` de ese directorio: un worktree
compilado desde el checkout principal no encuentra `bp.touch`. Compilar los dos con el mismo bundler, además, deja el
mismo orden de CSS.

**Pruebas.**
- `tests/e2e/responsive-formularios.spec.ts`, en `mobile-chromium` y en el proyecto nuevo `mobile-webkit` (iPhone 13),
  que solo corre ese archivo. Cubre:
  - trece tarjetas del AI Lab con campos o botones largos, cada una en su propia prueba, en español y en inglés;
  - A6 con su ejemplo, el aviso de Gemini de A7, las pestañas de A7 y el área del enlace de V5;
  - contacto en las dos lenguas, el MCP, «Mi cuenta», el diálogo de comentarios y la paleta.

  Cada pantalla se mide en 360×800, 412×915 y 844×390: sin desborde, con los campos dentro del viewport y fuentes de
  16 px o más. Corre con movimiento reducido, como la auditoría. Contra el build de producción de la rama pasan las
  36 pruebas en cada motor: 5,2 minutos en WebKit y 2,2 en Chromium. Contra `next dev --webpack`, con
  `E2E_PORT=3201 E2E_REUSE_SERVER=1`, también pasan las 36: 11 minutos en WebKit y 8 en Chromium.
- `tests/unit/responsive/formularios.test.ts` compila los SCSS tocados y comprueba cada regla dentro de la consulta
  táctil: 22 pruebas.
- Las unitarias que importan los componentes tocados suman 52 archivos: pasan 521 pruebas, y 3 ya estaban omitidas.
  Falla una, `cotejo/contract.test.ts`, que lee `node_modules/cotejo-core` desde el worktree. Ahí `node_modules` no
  existe, y la prueba no toca nada de la 060.
- `/es` y las páginas tocadas compilan en `next dev --webpack`, y el build de producción de la rama pasa, con
  TypeScript limpio.

**Lo que no se pudo reproducir sin un teléfono**
- **El zoom de iOS:** WebKit de Playwright en Windows no lo hace. Se midió la causa, la fuente de 16 px, y la lista lo
  confirma en el iPhone.
- **El teclado virtual:** Playwright no tiene uno. Que Mini Cherced flotante suba con el teclado (D-11) se comprobó en
  la prueba unitaria del SCSS. Usa el mismo mecanismo que ya tienen las hojas. Lo confirma V5-2 de la lista.
- **Los formularios en vivo (D-12):** piden llaves y sesión, así que en local no se pintan. Se comprobó su regla en el
  SCSS.
- **Las voces de WebKit:** sin voces en Windows, las listas de V2 no se pintan en WebKit, así que ahí la e2e no le exige
  campos a V2.
- **La sensación con el dedo:** las áreas de 44 px se midieron. La lista dice si se tocan sin esfuerzo.

**Preguntas abiertas.** Las ocho, de P-6001 a P-6008, quedan en su valor por defecto.

**Para otra línea.** Los resúmenes plegables y los botones de fuentes de «Sobre mí» que miden menos de 44 px no son
formularios. Quedan anotados en «Lo que se mira y no se toca».
