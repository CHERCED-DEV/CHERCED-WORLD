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

**Método.** El servidor de desarrollo (`next dev --webpack`) del commit de partida, sin llaves ni base de datos, así que
las demos corren en modo simulador y el panel usa el almacenamiento en memoria. Scripts de Playwright, fuera del repo,
abren cada pantalla así:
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

El resultado, defecto por defecto con su captura de antes y de después, queda en «Cómo quedó».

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
