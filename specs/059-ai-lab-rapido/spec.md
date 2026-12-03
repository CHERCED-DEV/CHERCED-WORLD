# 059 — El AI Lab rápido con 25 tarjetas

Pedido del autor, 2 de diciembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 6, línea L18). Para el
entrevistador que abre el AI Lab desde el celular y toca «Probar», y para el ingeniero de frontend que pregunta «¿cómo
sabes que es rápido?». La página `/{lang}/ai-lab` pasó de 19 a 25 tarjetas sin que nadie la midiera entera, y su e2e
pesado ya no cabe en 30 s con varios procesos.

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
