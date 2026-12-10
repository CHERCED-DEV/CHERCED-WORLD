# 059 — El AI Lab rápido con 25 tarjetas

Pedido del autor, 2 de diciembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 6, línea L18). Para el
entrevistador que abre el AI Lab desde el celular y toca «Probar», y para el ingeniero de frontend que pregunta «¿cómo
sabes que es rápido?». La página `/{lang}/ai-lab` pasó de 19 a 25 tarjetas sin que nadie la midiera entera, y su e2e
pesado ya no cabe en 30 s con varios procesos.

Estado final: aprobada por el autor el 10 de diciembre de 2026, con sus preguntas abiertas en su valor por defecto.

Estado: provisional, 2 de diciembre de 2026. Se construye con las preguntas abiertas en su valor por defecto, y el autor
la confirma, la cambia o la tumba al revisarla ([aprobacion.md](../041-pruebame-en-vivo/aprobacion.md), ola 6).

## Qué hace

Mide la página contra el build de producción, quita el trabajo que el visitante no ve y vuelve a medir en las mismas
condiciones. No cambia nada de lo que se ve: ni el glass, ni el orden de las tarjetas, ni los temas, ni los textos, ni
la ficha de cada tarjeta. Las capturas de antes y de después se comparan píxel a píxel.

## Qué prueba en la entrevista

- **Prueba 3, calidad de código:** medir antes de cambiar, cambiar solo lo que la medición justifica y probar con
  capturas que el diseño aprobado no se movió.
- **Prueba 4, entregar rápido:** una página de 25 tarjetas que sigue respondiendo en un celular de gama media.
- **Públicos:** el AI Engineer full-stack que habla de Core Web Vitals, y el cliente de consultoría que pregunta si el
  sitio aguanta crecer.

## Línea base (2 de diciembre de 2026)

**Método.** El build de producción del commit `3564460` (etiqueta `041-base-ola6`), con `next build` y `next start` en
el puerto 3158. Un script de Playwright abre `/es/ai-lab` en un contexto nuevo por corrida, sin caché, con la intro ya
vista, como el e2e:
- **Celular:** 390×844, DPR 3, táctil, agente de Pixel 7 y la CPU a 4× con el freno de las DevTools.
- **Escritorio:** 1280×800, sin freno.
- **Qué mide:**
  - LCP, CLS, la suma de las tareas largas después del FCP y hasta los 10 s (TBT) y el tiempo de script, layout y
    estilo del hilo principal;
  - el trabajo del hilo principal por cuadro en reposo, entre los 6 y los 10 s, con su CPU real;
  - el JavaScript que baja la página, con su tamaño total y el de su chunk más grande, comprimido y sin comprimir;
  - los nodos del DOM;
  - el INP de abrir dos demos que no descargan modelos: R1, el simulador de sagas (liviana), y A14, la pizarra. Se
    toca «Probar» y se lee la Event Timing API, con la espera, el proceso y la pintura.

Mediana de 7 corridas por perfil. La máquina es la laptop del autor, compartida con otras líneas, así que el ruido es
alto: la tabla final de antes y después alterna los dos builds en la misma sesión. Chromium de Playwright corre sin GPU,
así que la pintura del glass sale más cara que en un navegador real; las cifras sirven para comparar, no como valor de
campo.

**Resultado.**

| Medida | Celular (CPU 4×) | Escritorio |
|---|---|---|
| LCP | 1.800 ms | 564 ms |
| CLS | 0 | 0,033 |
| TBT hasta los 10 s | 1.991 ms | 0 ms |
| Script, layout y estilo hasta los 10 s | 1.367, 1.055 y 1.321 ms | 276, 179 y 186 ms |
| CPU del hilo principal por cuadro, en reposo | 10,5 ms (14 cuadros por segundo) | 4,8 ms (22 cuadros por segundo) |
| JavaScript (archivos, comprimido / sin comprimir) | 21 archivos, 261 KB / 817 KB | 27 archivos, 300 KB / 927 KB |
| Chunk más grande | 72 KB / 229 KB (React DOM) | 72 KB / 229 KB (React DOM) |
| HTML | 114 KB / 1.133 KB | 114 KB / 1.133 KB |
| Elementos del DOM | 5.760 | 5.770 |
| INP al abrir R1 | 856 ms (espera 167, proceso 24, pintura 677) | 320 ms (espera 7, proceso 3, pintura 311) |
| INP al abrir A14 | 616 ms (espera 169, proceso 21, pintura 457) | 288 ms (espera 8, proceso 3, pintura 278) |

**Lo que encontró la medición.**
1. **En el celular, cada cuadro cuesta caro por las 25 tarjetas.** El fondo animado pide un cuadro tras otro, y cada
   cuadro recorre las capas de toda la página: la flotación y el barrido de cada tarjeta son animaciones atadas al
   scroll y crean capas aunque la tarjeta esté a diez pantallas. En una traza de la carga más 12 s de reposo, con la CPU
   a 4×, 13 de los 17 s de tareas del hilo principal son preparar cuadros: subir capas (`DoUpdateLayers`), pintar y
   armar el árbol de capas (`Layerize`), unos 85 ms por cuadro. Ese trabajo es el que retrasa el toque: el INP de abrir
   una demo es casi todo espera y pintura, y el proceso del clic no llega a 30 ms. Inyectando `content-visibility: auto`
   en las tarjetas, la misma traza baja a unos 45 ms por cuadro: `Layerize` pasa de 13,7 a 2,7 ms y la pintura, de
   16,7 a 4,6 ms.
2. **En escritorio no hay tareas largas.** El INP de abrir una demo es casi todo pintura: la tarjeta abierta pasa a
   ocupar las dos columnas y el glass con `backdrop-filter` se vuelve a pintar, sin GPU.
3. **`zod` baja solo en esta página:** 32 KB comprimidos y 112 KB sin comprimir. Llega porque el registro de eventos del
   laboratorio importa, junto con sus constantes, el esquema que valida la ruta del servidor.
4. **Las demos sí cargan diferido.** Ningún chunk de una demo baja al cargar la página; cada demo baja su código al
   abrirla. El registro solo guarda una función de carga por demo.
5. **El DOM tiene 5.760 elementos**, y 2.111 son el resaltado del código dentro de «El código», cerrado. Se quedan:
   la página sin JavaScript los muestra igual.
6. **El HTML pesa 1,13 MB sin comprimir**, y el 62 % es la carga de React Server Components con el árbol de las 25
   tarjetas. Hace falta para hidratar lo que pinta el servidor.
7. **El e2e pesado** (`tests/e2e/x0/ai-lab.spec.ts`) con los 4 procesos por defecto: 24 pasan y 4 se pasan de 30 s.
   Fallan dos del consentimiento en escritorio, la página entera en inglés en el celular y axe en el celular. Abrir la
   página tarda de 11 a 13 s con cuatro navegadores a la vez, y el análisis de axe de la página entera, de 5 a 6 s.
8. **El ruido.** El celular de esta tabla se midió con la laptop cargada: en reposo dio 14 cuadros por segundo, y en
   corridas más tranquilas da 28. De una corrida a otra, el TBT va de 200 a 2.500 ms y el INP, del simple al doble. La
   CPU por cuadro es la medida más estable, porque no cuenta la espera.

## Historias de usuario

### H1 — Tocar «Probar» en el celular responde antes (P1)

El visitante baja por el AI Lab en un celular de gama media y toca «Probar» en una demo. La página no pinta lo que está
lejos de la pantalla, así que cada cuadro cuesta menos y el toque espera menos.

**Por qué esta prioridad:** el celular es donde el autor revisa y donde la página está más cargada.

**Prueba independiente:** con la misma medición, en el perfil de celular, el trabajo por cuadro y el INP de abrir R1 y
A14 bajan frente a la línea base.

**Escenarios:**

1. **Dado** el AI Lab en el celular, ya hidratado, **cuando** una tarjeta está lejos de la pantalla, **entonces** el
   navegador no pinta su contenido, y la tarjeta conserva su alto exacto.
2. **Dado** que el visitante baja por la página, **cuando** una tarjeta se acerca a la pantalla, **entonces** se pinta
   antes de entrar y se ve igual que hoy.
3. **Dado** una demo abierta, **cuando** el visitante sigue bajando, **entonces** esa tarjeta se pinta siempre, como
   hoy, y nada de su demo se recorta.

### H2 — La página se ve igual (P1)

Nada de lo que se ve cambia: ni con JavaScript ni sin él, ni en el celular ni en escritorio, ni en tema claro ni oscuro.

**Por qué esta prioridad:** el diseño está aprobado. Una mejora de rendimiento que mueve un píxel es una regresión.

**Prueba independiente:** capturas antes y después de la página completa y por tramos de scroll, en ES, que coinciden
píxel a píxel.

**Escenarios:**

1. **Dado** el build de antes y el de después, **cuando** se captura la página completa y cada tramo de scroll en el
   celular y en escritorio, en tema claro y oscuro, **entonces** las capturas coinciden.
2. **Dado** la página sin JavaScript, **cuando** se captura, **entonces** es igual a la de hoy.
3. **Dado** un enlace directo a una tarjeta (`/es/ai-lab#lab-a11`), **cuando** carga, **entonces** la tarjeta queda
   en el mismo lugar que hoy.

### H3 — La página baja menos JavaScript (P2)

**Por qué esta prioridad:** cada kilobyte se descarga, se compila y se ejecuta en el celular, pero la página ya carga
rápido; es la mejora más barata.

**Prueba independiente:** el JavaScript que baja `/es/ai-lab` deja de incluir `zod`, y una prueba del grafo de imports
lo vigila.

**Escenarios:**

1. **Dado** la página del AI Lab, **cuando** carga, **entonces** no baja `zod` ni el código de ninguna demo.
2. **Dado** una demo cerrada, **cuando** el visitante toca «Probar», **entonces** su código baja en ese momento.

### H4 — El e2e pesado del AI Lab pasa con los procesos por defecto (P2)

**Por qué esta prioridad:** una suite que solo pasa con un proceso deja de correrse.

**Prueba independiente:** `tests/e2e/x0/ai-lab.spec.ts` pasa con los procesos por defecto de Playwright contra el build
de producción.

**Escenarios:**

1. **Dado** el build de producción y los procesos por defecto, **cuando** corre el e2e del AI Lab, **entonces** pasa
   sin subir ningún límite de tiempo.
2. **Dado** una prueba que sigue lenta solo por el tamaño de la página, **cuando** se ajusta, **entonces** comprueba lo
   mismo que antes y el ajuste queda explicado.

## Casos límite

- **Girar el celular o cambiar el ancho de la ventana:** las tarjetas lejanas volverían a su alto viejo. La página
  vuelve a pintarlas todas una vez y guarda el alto nuevo.
- **Una fuente que termina de cargar tarde:** la página espera a las fuentes antes de dejar de pintar lo lejano.
- **Pasar a escritorio (992 px o más):** las tarjetas van en dos columnas alineadas por subgrid, y ahí no se aplica el
  cambio, porque rompería la alineación entre las dos tarjetas de cada fila.
- **Un navegador sin `content-visibility` o sin `:has()`:** la regla no aplica y la página se comporta como hoy.
- **Buscar en la página (Ctrl+F), el lector de pantalla y el foco con Tab:** el contenido que no se pinta sigue en el
  DOM y en el árbol de accesibilidad; el navegador lo pinta cuando lo encuentra o lo enfoca.
- **«Borrar lo que el laboratorio guardó» con tarjetas lejanas declinadas o con permiso:** su aviso cambia aunque no
  se pinten, y su alto se corrige al acercarse.
- **Una demo abierta lejos de la pantalla:** se sigue pintando, porque una demo puede tener contenido que se sale de la
  tarjeta o que se ubica fijo en la pantalla.
- **Imprimir la página:** la regla es solo de pantalla, así que al imprimir todas las tarjetas se pintan como hoy, sin
  depender de cómo cada navegador trata el contenido que no se pinta.

## Requisitos

- **FR-5901** La línea base y la medición final usan el mismo método: el build de producción, los dos perfiles, las
  mismas medidas y la misma página.
- **FR-5902** El método y el script de medición quedan en la spec, para repetirlos.
- **FR-5903** En pantalla y por debajo de 992 px, cada tarjeta del AI Lab que no tiene su demo abierta deja de pintar
  su contenido cuando está lejos de la pantalla (`content-visibility: auto`). Al imprimir, se pintan todas.
- **FR-5904** El cambio de FR-5903 se activa con JavaScript, después de que la página pintó todas las tarjetas una vez
  con sus fuentes, para que cada tarjeta conserve su alto exacto (`contain-intrinsic-size: auto`).
- **FR-5905** Si cambia el ancho de la ventana, la página desactiva FR-5903, deja que las tarjetas se pinten una vez y lo
  vuelve a activar. Un cambio solo de alto no lo dispara.
- **FR-5906** Una tarjeta con su demo abierta se pinta siempre.
- **FR-5907** Desde 992 px, las tarjetas se pintan como hoy, con su alineación por subgrid.
- **FR-5908** Sin JavaScript, la página no cambia.
- **FR-5909** El código que el AI Lab manda al navegador no incluye `zod`.
- **FR-5910** El registro de demos no importa el código de ninguna demo: cada demo baja su código al abrirla.
- **FR-5911** Las capturas de antes y después (página completa y tramos de scroll; celular y escritorio; ES; tema
  claro, oscuro y sin JavaScript) se comparan píxel a píxel. Si alguna difiere, la diferencia se explica.
- **FR-5912** El e2e pesado del AI Lab pasa con los procesos por defecto. Si una prueba sigue lenta solo por el tamaño de
  la página, se ajusta lo justo, sin subir límites de tiempo y sin perder lo que comprueba.
- **FR-5913** Ninguna medición llama a una API real ni abre demos que descargan modelos.

## Criterios de éxito

- **SC-5901** En el celular, la CPU del hilo principal por cuadro en reposo baja al menos un 15 % frente a la línea base.
- **SC-5902** En el celular, el INP de abrir R1 y el de abrir A14 bajan frente a la línea base, en la mediana de las
  corridas alternadas.
- **SC-5903** LCP y CLS no empeoran en ningún perfil.
- **SC-5904** El JavaScript que baja la página es al menos 30 KB comprimidos más liviano.
- **SC-5905** El 100 % de las capturas de antes y después coinciden píxel a píxel, o cada diferencia está explicada.
- **SC-5906** El e2e del AI Lab pasa con los procesos por defecto, sin subir ningún límite de tiempo.
- **SC-5907** Cero llamadas a APIs reales y cero descargas de modelos durante las mediciones y las pruebas.

## Incluye

- La línea base y la medición final contra el build de producción, con el método y el script.
- `content-visibility: auto` por tarjeta en una columna, activado después del primer pintado y con el alto exacto.
- `zod` fuera del código del AI Lab que baja al navegador.
- Pruebas: unitarias del activador y del grafo de imports, y e2e de que nada cambia de lugar y de que las demos bajan al
  abrirlas.
- Las capturas de antes y después, y su comparación.
- Los ajustes justos del e2e pesado, si hacen falta.

## No incluye

- Cambiar el diseño: el glass, el fondo animado, la flotación y el barrido de las tarjetas, el orden, los temas, los
  textos o la ficha.
- `content-visibility` en escritorio (P-5901).
- Bajar el número de nodos del DOM o el tamaño del HTML: el resaltado del código y el árbol de las tarjetas los necesita
  la página sin JavaScript (P-5904).
- Tocar el fondo animado, el pie de página o los gráficos del sitio, aunque también piden cuadros.
- Precargar el código de una demo antes del toque.
- Medir con GPU real o en un celular físico (P-5902).
- Cambiar los catálogos, los textos o el componente de una demo.
- Subir límites de tiempo de Playwright.

## Supuestos

- Los navegadores con `content-visibility: auto` también tienen `contain-intrinsic-size: auto` y `:has()`: Chromium y
  WebKit de Playwright los tienen.
- El alto recordado de una tarjeta (`contain-intrinsic-size: auto`) se guarda cada vez que se pinta, también antes de
  activar `content-visibility`.
- El contenido de una tarjeta cerrada no se sale de su caja: el relleno de la tarjeta es mayor que el anillo de foco.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-5901 | ¿`content-visibility` también en escritorio? | No: en dos columnas cada tarjeta es un subgrid de su fila, y la contención de layout lo rompe. Por tema tampoco: WebKit recorta las sombras del glass en el borde del tema, porque no aplica `overflow-clip-margin` a la contención de pintura |
| P-5902 | ¿Se mide en un celular físico o con GPU? | No: Chromium de Playwright sin GPU, en la laptop del autor. Sirve para comparar; el valor de campo lo da la vista previa |
| P-5903 | ¿Se saca `zod` del cliente con una enmienda compartida en `lib/ai/lab/`? | Sí, en un commit `base(059):` aparte: las constantes del registro de eventos pasan a un módulo sin `zod` y `events.ts` las reexporta |
| P-5904 | ¿Se baja el DOM o el HTML? | No: lo que pesa es el resaltado del código y el árbol de las tarjetas, y la página sin JavaScript los muestra |
| P-5905 | ¿Se activa desde el primer pintado, con un alto estimado? | No: con un alto estimado, la página cambiaría de alto y los enlaces directos y el scroll quedarían en otra posición. Se activa después, con el alto exacto |
| P-5906 | ¿Dónde vive el script de medición? | En la carpeta de la spec, con sus resultados en JSON |
| P-5907 | ¿Se quita el anclaje del scroll de las tarjetas lejanas, para que WebKit no corrija la flotación? | No: el anclaje sostiene lo que se ve si una tarjeta lejana cambia de alto, por ejemplo con «Borrar». En WebKit la corrección es de 1 px como mucho al hacer scroll, y los enlaces directos a una tarjeta caen en el mismo lugar que antes (ver «Cómo quedó») |

## Cómo quedó (3 de diciembre de 2026)

Construida por la línea L18 en la rama `lane/059-rendimiento`, desde la etiqueta `041-base-ola6`, con las preguntas
abiertas en su valor por defecto. La enmienda compartida va en su commit `base(059):` aparte (`9cc78aa`).

**Lo que cambió.**
- **`content-visibility: auto` por tarjeta, en una columna** (`8199660` y `f7cb6c9`). `LabLazy` arranca
  `startLabLazy` sobre la raíz de la página: espera `document.fonts.ready` y dos cuadros, y pone `data-cw-ailab-lazy`.
  Con ese atributo, en pantalla y por debajo de 992 px, cada tarjeta sin su demo abierta lleva
  `content-visibility: auto`; su alto exacto ya quedó guardado con `contain-intrinsic-size: auto 900px` (el 900 solo
  se usaría si una tarjeta nunca se hubiera pintado). Si cambia el ancho, quita el atributo, deja pintar dos cuadros y
  lo vuelve a poner. Al imprimir, la regla no aplica. Se probó en Chromium y WebKit que el alto recordado es el exacto
  cuando la regla llega después del primer pintado, y el estimado cuando llega desde el inicio.
- **`zod` fuera del cliente** (`9cc78aa` y `23aa79b`). `lib/ai/lab/event-rules.ts` tiene las constantes y
  `downloadDetail`; `events.ts` las reexporta para la ruta del servidor. La página deja de bajar el chunk de `zod`.
- **El e2e pesado, lo justo** (`97cf7f6` y `69a5b6a`), más abajo.

### La medición de después

El mismo script ([medir.mjs](./medir.mjs)), los mismos perfiles, la misma página y la misma laptop que la línea base.
Los dos builds de producción, `3564460` (antes) y `f7cb6c9` (después), se alternan en la misma sesión: tres rondas de
tres corridas por build, con el orden cambiado en cada ronda, y la mediana de las nueve corridas. Sin GPU, como la línea
base. Ninguna corrida pidió nada fuera del sitio ni abrió una demo que descargue modelos. Los datos, corrida por
corrida, están en [medicion.json](./medicion.json).

| Medida | Celular, antes | Celular, después | Escritorio, antes | Escritorio, después |
|---|---|---|---|---|
| LCP | 992 ms | 768 ms | 320 ms | 272 ms |
| CLS | 0 | 0 | 0 | 0 |
| TBT hasta los 10 s | 1.182 ms | 566 ms | 0 ms | 0 ms |
| Script, layout y estilo hasta los 10 s | 1.146, 472 y 799 ms | 1.010, 342 y 697 ms | 203, 71 y 91 ms | 183, 60 y 88 ms |
| CPU del hilo principal por cuadro, en reposo | 7,3 ms (31 cuadros por segundo) | 4,8 ms (48 cuadros por segundo) | 3,6 ms (33 cuadros por segundo) | 3,3 ms (34 cuadros por segundo) |
| JavaScript (archivos, comprimido / sin comprimir) | 21 archivos, 261 KB / 817 KB | 20 archivos, 229 KB / 708 KB | 27 archivos, 300 KB / 927 KB | 26 archivos, 268 KB / 818 KB |
| Chunk más grande | 72 KB / 229 KB (React DOM) | 72 KB / 229 KB (React DOM) | 72 KB / 229 KB (React DOM) | 72 KB / 229 KB (React DOM) |
| HTML | 114 KB / 1.133 KB | 115 KB / 1.134 KB | 114 KB / 1.133 KB | 115 KB / 1.134 KB |
| Elementos del DOM | 5.760 | 5.759 | 5.770 | 5.769 |
| INP al abrir R1 | 400 ms (espera 85, proceso 15, pintura 314) | 320 ms (espera 78, proceso 7, pintura 233) | 240 ms (espera 6, proceso 2, pintura 233) | 208 ms (espera 5, proceso 2, pintura 202) |
| INP al abrir A14 | 304 ms (espera 76, proceso 9, pintura 217) | 280 ms (espera 69, proceso 8, pintura 160) | 216 ms (espera 4, proceso 1, pintura 211) | 232 ms (espera 6, proceso 2, pintura 225) |

**Lectura.**
- **SC-5901, cumplido.** En el celular, la CPU del hilo principal por cuadro en reposo baja de 7,3 a 4,8 ms (−34 %), y
  las nueve corridas de después quedan por debajo de las nueve de antes (de 4,0 a 6,2 ms, contra 6,4 a 10,2). Bajan
  también el TBT (−52 %), el layout (−28 %) y el estilo (−13 %).
- **SC-5902, cumplido.** En el celular, el INP de abrir R1 baja de 400 a 320 ms (−20 %) y el de A14, de 304 a 280 ms
  (−8 %). Lo que más baja es la pintura después del toque (−26 % en las dos).
- **SC-5903, cumplido.** El LCP no empeora (baja en los dos perfiles) y el CLS sigue en 0.
- **SC-5904, cumplido.** El JavaScript baja 31 KB comprimidos en el celular y 32 KB en escritorio, con un archivo menos:
  el chunk de `zod`, 109 KB sin comprimir. Por eso también hay un elemento menos en el DOM, su `<script>`. El HTML
  crece 1 KB sin comprimir, con la referencia al componente `LabLazy` en la carga de React Server Components.
- **Escritorio** no usa `content-visibility`: su CPU por cuadro baja un 6 % y su INP de A14 sube de 216 a 232 ms,
  dentro del ruido (las corridas de A14 van de 168 a 296 ms en los dos builds).
- **Frente a la línea base.** Esta sesión corrió con la laptop más tranquila que la del 2 de diciembre: el mismo build de
  antes dio 31 cuadros por segundo en reposo, contra 14. Por eso las cifras de antes de esta tabla son menores que las
  de la línea base. La comparación vale dentro de esta tabla, que alterna los dos builds.

### Las capturas

Página completa y tramos de scroll de tres cuartos de pantalla, en ES, con tema claro, oscuro y sin JavaScript, del
build de antes y del de después, con el fondo animado oculto y las animaciones congeladas igual en los dos. Celular a
390×844 con DPR 2 y escritorio a 1280×800, en Chromium; el celular también en WebKit. Son 177 imágenes por build, más
69 de WebKit con el anclaje del scroll apagado, comparadas píxel a píxel con scripts de Playwright en una carpeta
temporal.
- **Sin JavaScript** (celular y escritorio en Chromium, celular en WebKit): idénticas píxel a píxel.
- **Escritorio** (Chromium): las dos páginas completas, idénticas. De los 36 tramos, 11 son idénticos y el resto
  difiere en 13 píxeles o menos, casi todos con un cambio de color menor a 24 sobre 765: el suavizado de un borde. En
  escritorio la regla no aplica.
- **Celular en Chromium:** ninguna caja se mueve, pero el texto de algunas líneas cae medio píxel de CSS más arriba o
  más abajo. La contención de pintura de `content-visibility` hace que cada tarjeta ajuste su contenido a su propio
  píxel; sin ella, cada línea se ajusta por su cuenta desde la página. Como la textura del glass es ruido fino, ese
  medio píxel también cambia los píxeles del fondo vecino: hasta un 3,4 % de cada tramo y un 22 % de la página
  completa, con un cambio de color mayor a 24. Lado a lado, los recortes se ven iguales. Es lo único que la regla
  cambia en la imagen, y no se puede quitar sin quitar la contención.
- **Celular en WebKit:** los tramos que caen en el mismo scroll son iguales salvo el suavizado; los demás quedan
  corridos de 1 a 4 px por el anclaje del scroll (abajo). Con el anclaje apagado en los dos builds, los 66 tramos caen
  en el mismo scroll y ninguno tiene un píxel con un cambio de color mayor a 24. En la página completa, las tarjetas
  lejanas salen vacías: WebKit no pinta el contenido saltado fuera de la pantalla, aunque la captura sea de la página
  entera. Al hacer scroll se pintan, como muestran los tramos. Por eso la regla quedó solo de pantalla (`f7cb6c9`):
  imprimir no depende de cómo cada navegador trata ese contenido.
- **La geometría.** En Chromium y WebKit, en celular y escritorio, las 5.483 cajas de la página tienen el mismo lugar y
  el mismo tamaño en los dos builds, con 0,000 px de diferencia, y la página el mismo alto: 20.409 px en el celular y
  10.408 en escritorio.

### El anclaje del scroll en WebKit

WebKit de Playwright tiene activado el anclaje del scroll (`overflow-anchor`): cuando el elemento que usa de ancla se
mueve en un layout, corrige el scroll. Y cuenta como movimiento la flotación de la tarjeta, que es un `translate` atado
al scroll. Con `content-visibility`, cada tarjeta que entra o sale de la zona pintada provoca un layout, así que esa
corrección pasa más seguido. Medido en el celular con el build de `23aa79b` (`f7cb6c9` solo cambia la impresión):
- **Saltos de tres cuartos de pantalla** (`scrollTo`): antes, 4 de 30 saltos quedan 4 px más arriba; después, 27 de
  30, de 3 a 4 px. Con el anclaje apagado o sin la flotación, 0 de 30 en los dos builds. El layout no se mueve en
  ningún caso.
- **Scroll seguido, de 96 en 96 px a lo largo de 9.000 px:** antes, 2 correcciones; después, 21; de 1 px como mucho en
  los dos builds.
- **Enlaces directos a una tarjeta** (`#lab-…`, probados con cuatro): caen exactamente en el mismo lugar en los dos
  builds.
- **Chromium** no hace esas correcciones en ningún build: sus tramos caen todos en el scroll pedido.

Quitar el anclaje de las tarjetas lo evitaría, pero el anclaje es el que sostiene lo que se ve si una tarjeta lejana
cambia de alto, por ejemplo con «Borrar». Queda como está (P-5907).

### El e2e pesado

Con los 4 procesos por defecto, contra el build de producción: antes, 24 pasan y 4 se pasan de 30 s; después, cuatro
corridas seguidas con 35 de 35 en verde (tres con el build de `23aa79b` y una con el de `f7cb6c9`; las 16 omitidas son
de `no-js` o de otro proyecto, por diseño), de 2,0 a 2,8 minutos cada una. En la última, la prueba más lenta tardó
16 s. Ningún límite de tiempo subió. Los ajustes (`97cf7f6`):
- la página entera lee las 25 tarjetas de una vez y las compara en una sola aserción, en vez de cien esperas seguidas;
- axe en tema claro y en tema oscuro son dos pruebas, en el mismo proceso y una tras otra;
- axe corre en modo legacy: las mismas reglas y los mismos resultados, sin abrir una página aparte para terminar (de
  8,5 a 4,5 s por análisis en escritorio, medido);
- el análisis con el diálogo de consentimiento abierto mira el diálogo, porque la página entera ya la miran las dos
  pruebas de accesibilidad.

Las pruebas nuevas (`97cf7f6` y `69a5b6a`) comprueban que en una columna las tarjetas cerradas usan
`content-visibility` en pantalla y no al imprimir, con el mismo alto y lugar que sin él; que en escritorio y sin
JavaScript no lo usan; y que una demo abierta se sigue pintando aunque quede lejos, y su código baja al abrirla.

### Pruebas que corrieron

- `npx vitest run tests/unit/x0 tests/unit/lab`: 16 archivos y 138 pruebas en verde. Una corrida con la máquina
  cargada falló por tiempo en `catalog.test.ts`, que la línea no tocó, y pasó en las siguientes.
- `npm run lint` y `npm run typecheck`: en verde.
- `npx playwright test tests/e2e/x0/ai-lab.spec.ts`, con `E2E_PORT=3158` y `E2E_REUSE_SERVER=1` contra `next start` del
  build de después: 35 de 35.
- La medición alternada, las capturas, la geometría y las sondas de scroll, contra los dos builds de producción. Solo
  `medir.mjs` queda en la spec; los demás scripts y las imágenes vivieron en una carpeta temporal.
- Nombres prohibidos contra `041-base-ola6`: el diff en cero.
- Ninguna prueba ni script llamó a un modelo real ni descargó modelos.

Al terminar se apagó `next start`, el puerto 3158 quedó libre y se borraron los dos builds temporales.

### Lo que queda

- **Para el integrador:** ninguna estación, entrada del sitemap ni línea del README, porque no hay página ni ruta nueva y
  el registro de estaciones no se tocó. Si quiere citar la mejora en los textos de evidencia del AI Lab, las cifras
  están en la tabla de la medición. La enmienda `base(059):` toca `lib/ai/lab/` y conviene revisarla sola. No hay
  dependencias nuevas.
- **Para el autor:** confirmar o cambiar P-5901 a P-5907, y abrir el AI Lab en su iPhone y en un Android de gama media
  para ver que nada cambió: aquí se midió sin GPU y con los navegadores de Playwright, no en un teléfono.
