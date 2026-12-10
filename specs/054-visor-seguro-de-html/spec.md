# 054 — Visor seguro del HTML que genera la IA

Pedido del autor, 29 de noviembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 4, línea L14). Para el
entrevistador de AI Engineer o de frontend senior, y para el equipo que muestra en su producto el HTML que escribe un
modelo. Crece dentro de la A8, «De captura a componentes» ([024](../024-captura-a-componentes/spec.md)), sin quitarle
nada.

Estado final: aprobada por el autor el 10 de diciembre de 2026, con sus preguntas abiertas en su valor por defecto.

Estado: provisional, 29 de noviembre de 2026. Se construye con las preguntas abiertas en su valor por defecto, y el
autor la confirma, la cambia o la tumba al revisarla ([aprobacion.md](../041-pruebame-en-vivo/aprobacion.md), ola 4).

## Qué hace

Hoy la A8 recibe una captura y devuelve un árbol de componentes del sistema de diseño del sitio: nodos, props, cajas
y huecos. Esta spec la hace crecer de tres formas:
- **el árbol se vuelve un borrador HTML,** sin modelo y sin gasto: una maqueta con cada caja en su cuadrícula, con el
  nombre y las props de cada pieza;
- **el borrador se ve en un visor aislado:** un `iframe` sin permisos, con su propia política de seguridad de
  contenido (CSP) y con un saneador que pasa antes;
- **una galería de ataques demuestra que aguanta,** y el visitante puede pegar el HTML de cualquier IA para verlo con
  las mismas garantías, sin que salga de su navegador.

Una caja de cristal cuenta qué se quitó y por qué, qué permite el visor, qué CSP aplica y cuánto pesa el documento.

## Qué prueba en la entrevista

- **Prueba 3, código de calidad (principal):** dos funciones puras con pruebas (el escape del borrador y el saneador),
  y una defensa en capas que se comprueba en tres niveles: la función, el visor y el navegador.
- **Prueba 1, agentes:** lo que escribe un modelo es un dato no confiable, también cuando es HTML. La guarda vive en el
  código, no en el prompt.
- **Públicos:** el AI Engineer que tiene que mostrar la salida de un modelo sin riesgo, y el frontend senior que conoce
  `sandbox`, `srcdoc` y CSP.

## Caso de negocio

- **Problema:** cada vez más productos muestran HTML que escribe un modelo: prototipos, correos, reportes, páginas de
  aterrizaje. Pegarlo tal cual en la página abre la puerta a un XSS por inyección indirecta: el modelo copia un
  `<script>`, un `onerror` o un formulario que venía escondido en el material que leyó.
- **Para quién:** equipos que agregan una «vista previa» de lo que genera la IA: constructores de páginas, asistentes
  de correo y herramientas internas.
- **Qué evita:** robo de sesión, exfiltración con formularios o imágenes espía, redirecciones y suplantación dentro de
  la vista previa.
- **Cómo se mide en la demo:** siete ataques, cada uno quitado por el saneador y, además, sin permisos para correr en
  el visor. Las pruebas lo verifican en los tres niveles (SC-5401 a SC-5406).

## Historias de usuario

### H1 — Ver el borrador HTML del árbol (P1)

El entrevistador analiza la captura de ejemplo de la A8. Debajo del árbol aparece el borrador HTML: la misma
cuadrícula del bosquejo, ahora con el nombre, la pieza y las props de cada nodo, y una leyenda. Lo descarga como
`.html`.

**Por qué esta prioridad:** es el puente entre lo que ya hace la A8 y el visor. Sin borrador no hay nada que ver.

**Prueba independiente:** con el árbol del simulador, la función arma un borrador que pasa por el saneador sin perder
nada.

**Escenarios:**

1. **Dado** el árbol de la captura de ejemplo, **cuando** termina el análisis, **entonces** el borrador aparece en el
   visor con una caja por nodo.
2. **Dado** un nodo cuyas props traen `<img src=x onerror=alert(1)>`, **cuando** se arma el borrador, **entonces** el
   texto aparece escrito tal cual y no como una etiqueta.
3. **Dado** el borrador en pantalla, **cuando** el entrevistador lo descarga, **entonces** recibe un `.html` con la CSP
   del visor adentro.

### H2 — Ver que el visor aguanta (P1)

El entrevistador abre la galería de ataques y elige uno: un `<script>`, un `onerror`, un enlace `javascript:`, un
formulario que exfiltra, una `meta refresh`, CSS que pide una imagen externa o un `iframe` anidado. Ve el código del
ataque, lo que el saneador quitó y por qué, y el resultado en el visor. Nada se ejecuta.

**Por qué esta prioridad:** es la razón de ser de la spec: «puedes intentar romperlo».

**Prueba independiente:** cada ataque de la galería tiene su caso en la prueba de la función y en la del navegador.

**Escenarios:**

1. **Dado** el ataque del `<script>`, **cuando** el entrevistador lo elige, **entonces** la caja de cristal dice que el
   saneador quitó el `script`.
2. **Dado** cualquier ataque de la galería, **cuando** se carga en el visor, **entonces** el título de la página sigue
   igual.
3. **Dado** cualquier ataque de la galería, **cuando** se carga en el visor, **entonces** no aparece ningún diálogo.
4. **Dado** el formulario que exfiltra, **cuando** se carga en el visor, **entonces** sus campos quedan como maqueta y
   no hay formulario que enviar.

### H3 — Pegar tu propio HTML (P2)

El visitante pega el HTML que le dio otra IA, de hasta 50 KB, y lo ve en el visor con las mismas garantías. Nada sale
de su navegador.

**Por qué esta prioridad:** convierte la demo en una herramienta, pero la galería ya prueba lo esencial.

**Prueba independiente:** un HTML pegado con un ataque se ve saneado y la página no hace ningún pedido de red al
procesarlo.

**Escenarios:**

1. **Dado** un HTML de 3 KB con un `<script>`, **cuando** el visitante lo pega y pide verlo, **entonces** el visor lo
   muestra sin el `script`.
2. **Dado** un texto de más de 50 KB, **cuando** el visitante lo pega, **entonces** la tarjeta dice cuánto pesa y no
   lo procesa.
3. **Dado** un HTML pegado, **cuando** el visitante lo ve en el visor, **entonces** la página no hace ningún pedido de
   red.

### H4 — La caja de cristal del visor (P2)

Junto al visor, la caja de cristal muestra:
- lo que quitó el saneador, agrupado por motivo, con un extracto de cada cosa;
- los permisos que el visor no tiene y qué impide cada uno;
- la CSP aplicada, directiva por directiva;
- el peso de lo que entró y del documento que se ve.

**Por qué esta prioridad:** hace visible el «cómo», pero el visor protege igual sin ella.

**Prueba independiente:** con el ataque del CSS externo, la caja nombra el `@import` y la `url()` externa y muestra la
CSP.

**Escenarios:**

1. **Dado** un ataque cargado, **cuando** el entrevistador abre la caja, **entonces** lee que el saneador no reemplaza
   al sandbox, sino que se suman.

### H5 — Sin JavaScript (P3)

Un rastreador o un visitante sin JavaScript abre el AI Lab. La tarjeta de la A8 explica el visor y muestra el borrador
de la captura de ejemplo, saneado en el servidor, en el mismo visor sin permisos, con la lista de ataques y lo que el
saneador quita de cada uno.

**Por qué esta prioridad:** cumple el principio IV y cuenta la demo a quien no la ejecuta, pero no agrega mecánica.

**Prueba independiente:** con JavaScript apagado, la tarjeta muestra el visor con el borrador.

**Escenarios:**

1. **Dado** el navegador sin JavaScript, **cuando** abre el AI Lab, **entonces** la tarjeta de la A8 muestra el
   borrador de ejemplo en un visor sin permisos.

## Casos límite

- **Vacío:** un texto vacío o de solo espacios no abre el visor; la tarjeta pide algo que mostrar.
- **Mayúsculas, entidades y espacios:** `JaVaScRiPt:`, `jav&#x61;script:` o un tabulador en medio del esquema se
  reconocen como `javascript:`.
- **Escapes de CSS:** `\75 rl(` se reconoce como `url(`.
- **Imágenes `data:`:** una imagen PNG, JPEG, GIF, WebP, AVIF o SVG en `data:` se ve; un `data:text/html` se quita.
- **SVG y MathML en línea:** se quitan enteros, porque cambian las reglas del parser y pueden esconder scripts.
- **Etiquetas sin cerrar o mal anidadas:** el resultado se escribe de nuevo, bien formado; el navegador nunca ve el
  original.
- **Un documento completo:** de `<html>`, `<head>` y `<body>` se toma el contenido; el título y las `meta` se ignoran.
- **Enlaces:** los `http` y `https` siguen visibles, pero no navegan: abren una ventana nueva que el visor no permite.
- **Entidades poco comunes:** una entidad con nombre que el saneador no conoce se ve escrita, no decodificada.
- **Árbol grande:** con 40 nodos, las cajas chicas recortan su texto y la leyenda lo trae completo.
- **Elementos de formulario sin formulario:** los campos y botones quedan como maqueta, sin nada que enviar.

## Requisitos

- **FR-5401** Una función pura convierte el árbol de la A8 en un borrador HTML:
  - una cuadrícula de 32 × 32 en la proporción de la captura;
  - una caja por nodo en su lugar, con su número, su nombre y su pieza, o «pieza nueva»;
  - una leyenda con el nombre, la pieza, la capa y las props de cada nodo;
  - el resumen y los huecos del análisis.
- **FR-5402** El escape de HTML va dentro de la función del borrador: todo texto del árbol (resumen, ids, nombres,
  props y huecos) sale con `&`, `<`, `>`, `"` y `'` escapados.
- **FR-5403** El borrador se arma en el navegador desde el árbol que ya devolvió la A8, también el del simulador. No
  llama a ningún modelo ni hace pedidos de red.
- **FR-5404** Un saneador, también función pura, recibe HTML y devuelve:
  - el HTML escrito de nuevo desde cero, con solo etiquetas y atributos de una lista permitida;
  - la lista de lo que quitó, cada cosa con su motivo y un extracto.
- **FR-5405** El saneador quita, con su motivo:
  - `script`, `iframe`, `frame`, `object`, `embed` y `applet`, con su contenido;
  - los atributos `on*`;
  - las URL `javascript:`, `vbscript:` y `data:` que no son imagen, y cualquier otro esquema que no sea `http`,
    `https`, `mailto` o `tel`;
  - `form` (deja sus campos como maqueta) y sus atributos de envío;
  - `meta`, incluida la `meta refresh`, `base` y `link`;
  - en CSS, la `url()` externa, el `image-set()` externo, el `@import` y `expression()`;
  - `svg` y `math` en línea, con su contenido;
  - las imágenes que no vienen en `data:`;
  - las etiquetas y los atributos fuera de la lista, aunque no sean un ataque conocido.
- **FR-5406** Antes de decidir sobre una URL o un CSS, el saneador decodifica las referencias de caracteres, quita
  espacios y controles del esquema y decodifica los escapes de CSS.
- **FR-5407** El visor es un `iframe` con `sandbox` vacío: sin `allow-scripts`, sin `allow-same-origin` y sin ningún
  otro permiso. El documento entra por `srcdoc`.
- **FR-5408** El documento del visor trae su propia CSP en un `<meta>`:
  `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'`.
- **FR-5409** Los enlaces que quedan en el visor abren en una ventana nueva, que el `sandbox` bloquea. El visor no
  navega.
- **FR-5410** La caja de cristal muestra:
  - lo quitado, agrupado por motivo y con su cuenta;
  - cada permiso que el visor no tiene y qué impide;
  - la CSP aplicada con cada directiva explicada;
  - el peso de la entrada y del documento del visor;
  - la frase «El saneador no reemplaza al sandbox: se suman».
- **FR-5411** La galería trae siete ataques: un `<script>`, un `onerror`, un enlace `javascript:`, un formulario que
  exfiltra, una `meta refresh`, CSS que pide una imagen externa y un `iframe` anidado. Cada uno muestra qué intenta, su
  código, lo que quitó el saneador y una comprobación en vivo de que el visor no tiene permisos y de que el título de
  la página no cambió.
- **FR-5412** El visitante puede pegar HTML de hasta 50 KB, medidos en bytes UTF-8, y verlo con el mismo saneador y el
  mismo visor. Lo que pasa del tope no se procesa, y la tarjeta dice cuánto pesa.
- **FR-5413** Nada de lo pegado sale del navegador ni se guarda: ni en el servidor ni en el almacenamiento del
  navegador.
- **FR-5414** El borrador saneado se descarga como `.html`, con la CSP del visor adentro. Lo pegado, ya saneado,
  también.
- **FR-5415** Sin JavaScript, la tarjeta de la A8 explica el visor y muestra el borrador de la captura de ejemplo,
  saneado en el servidor, en el mismo visor sin permisos, con la lista de ataques y lo que se quita de cada uno.
- **FR-5416** La A8 conserva todo lo que tiene: captura, análisis, árbol, bosquejo, huecos y descarga del JSON. No se
  agregan llamadas a Gemini ni una tarjeta nueva al AI Lab.
- **FR-5417** Textos en español y en inglés. Todo se opera con teclado y lector de pantalla: el visor tiene título y
  el resultado de sanear se anuncia.
- **FR-5418** Cada ataque de la galería se prueba en tres niveles:
  - la función lo quita;
  - el visor tiene `sandbox` sin permisos y la CSP correcta;
  - en el navegador no aparece ningún diálogo, no sale ningún pedido de red desde el visor y el título de la página no
    cambia.

## Entidades clave

- **Borrador:** el documento HTML que sale del árbol: cuadrícula, cajas, leyenda, resumen y huecos.
- **Quitado:** lo que el saneador sacó: tipo, motivo y extracto del original.
- **Ataque:** id, título, qué intenta, el HTML con la trampa y lo que el saneador debe quitar.
- **Documento del visor:** el HTML saneado dentro de un documento con su CSP, que entra al `iframe` por `srcdoc`.

## Criterios de éxito

- **SC-5401** El saneador quita la trampa de los siete ataques de la galería, en la prueba de la función.
- **SC-5402** En el navegador, recorrer la galería entera no abre ningún diálogo.
- **SC-5403** En el navegador, recorrer la galería entera no hace salir ningún pedido de red desde el visor.
- **SC-5404** En el navegador, recorrer la galería entera no cambia el título de la página.
- **SC-5405** Cargados sin saneador, solo con el `sandbox` y la CSP, ninguno de los ataques con script lo ejecuta.
- **SC-5406** El borrador de la captura de ejemplo pasa por el saneador sin que le quite nada.
- **SC-5407** Sanear 50 KB de HTML tarda 100 ms o menos en la máquina de desarrollo.
- **SC-5408** Con JavaScript apagado, la tarjeta de la A8 muestra el borrador de ejemplo en un visor sin permisos.
- **SC-5409** A 390 px de ancho, con la galería abierta, la página no se desplaza a lo ancho.
- **SC-5410** La A8 no suma pedidos a Gemini: el análisis sigue siendo uno por captura.

## No incluye

- Ejecutar el JavaScript que genera la IA, ni siquiera aislado: el visor no tiene `allow-scripts`. Un entorno para
  correr código pediría otro origen y es otra spec.
- Un saneador de propósito general como el de una biblioteca: la lista permitida alcanza para maquetas y lo que no
  está, sale.
- Cargar imágenes, fuentes o estilos externos: solo `data:`.
- Navegar desde el visor, ni en la misma ventana ni en una nueva.
- SVG y MathML en línea.
- Guardar, compartir o mandar a un servidor lo pegado.
- Generar HTML con un modelo: el borrador sale del árbol, sin Gemini.
- Convertir el borrador en componentes de React: es una maqueta, no código de producción.
- Un modo «sin saneador» en la pantalla: esa prueba vive en el e2e (P-5405).
- Una tarjeta nueva en el AI Lab, o más texto en el mapa de Mini Cherced.
- Dependencias nuevas.

## Costo y topes

- **API de modelos:** 0 USD. El borrador, el saneador y el visor corren en el navegador; la versión sin JavaScript, en
  el servidor al pintar la página. La A8 sigue gastando lo mismo que hoy en su análisis.
- **Tope:** 50 KB por HTML pegado (P-5402).

## Estación en la ruta de 10 minutos

- **Título:** «Rómpelo con HTML: un visor donde no corre nada».
- **Prueba:** 3, código de calidad (también suma a la 1).
- **Minutos:** 3.
- **Pasos:**
  1. abrir la A8 y elegir un ataque de la galería;
  2. abrir la caja de cristal: lo quitado, los permisos que no tiene el visor y la CSP;
  3. pegar el HTML de otra IA, o un ataque propio, y verlo en el visor;
  4. analizar la captura de ejemplo y descargar el borrador HTML.
- **Evidencia que se lleva al acta:**
  - el ataque elegido;
  - lo que quitó el saneador;
  - la comprobación de que el visor no tiene permisos.
- **Registro:** lo hace el integrador, con el contrato `RouteStation` de la 042.

## Supuestos

- Los navegadores que soporta el sitio respetan `sandbox` y `srcdoc` en el `iframe`, y la CSP de un `<meta>` en el
  documento del `srcdoc`.
- El documento del `srcdoc` también hereda la CSP del sitio, que no restringe estilos ni imágenes.
- El árbol de la A8 ya llega validado con su esquema; aun así, cada texto se trata como dato no confiable.
- Los dominios de los ataques usan `.example`, que está reservado y nunca resuelve.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-5401 | ¿Dónde vive el visor dentro de la A8? | El borrador, debajo del resultado del análisis. La galería y el pegado, en una sección propia de la tarjeta, fuera del permiso de Gemini, porque no envían nada |
| P-5402 | ¿Tope de lo pegado? | 50 KB: 50.000 bytes en UTF-8 |
| P-5403 | ¿Qué pasa con los enlaces `http` en el visor? | Se ven, pero no navegan: abren una ventana nueva que el `sandbox` bloquea |
| P-5404 | ¿Qué imágenes se permiten? | Solo `data:` de PNG, JPEG, GIF, WebP, AVIF y SVG. Nada externo |
| P-5405 | ¿Un modo «sin saneador» en la pantalla? | No. Se prueba en el e2e y lo cuenta la caja de cristal; en pantalla todo va saneado |
| P-5406 | ¿Qué se ve sin JavaScript? | El borrador de la captura de ejemplo, saneado en el servidor, y la lista de ataques con lo que se quita de cada uno |
| P-5407 | ¿Estación en la ruta? | Sí: prueba 3 que también suma a la 1, de 3 minutos. El integrador la registra |
| P-5408 | ¿Qué pasa con los formularios? | Se quitan `form` y sus atributos de envío; los campos y botones quedan como maqueta inerte |

## Cómo quedó (2 de diciembre de 2026)

Construida por la línea L14 en la rama `lane/054-visor`, desde la etiqueta `041-base-ola4c`, con las preguntas abiertas
en su valor por defecto. Son seis commits, sin push:
1. `docs(054)`: la spec, el plan y las tareas;
2. `base(054)`: la ficha de la A8 en el catálogo (T5401);
3. `feat(054)`: las funciones puras con sus pruebas;
4. `feat(054)`: los componentes en la A8;
5. `base(054)`: el bloque sin JavaScript (T5402);
6. `test(054)`: el e2e, la estación y el foco con teclado.

No hay dependencias nuevas, llamadas a Gemini, rutas de API ni variables.

**El saneador** (`lib/ailab/visor/`) es propio, porque la versión sin JavaScript lo corre en el servidor y ahí no hay
`DOMParser`.
- **Reescritura:** un tokenizador lee el HTML, y el saneador escribe de nuevo cada etiqueta permitida, con sus
  atributos entre comillas dobles y todo escapado. El navegador nunca lee el original. Si el tokenizador lee distinto
  que un navegador, solo cambia cómo se ve, nunca qué corre. Una prueba verifica que cada etiqueta de la salida está en
  la lista y que ningún atributo empieza con `on`.
- **Lo quitado:** 18 tipos, cada uno con su motivo en ES y EN y un extracto del original.
- **Las URL:** se deciden después de decodificar las entidades y de quitar espacios y controles.
- **El CSS:** se parte en reglas, reglas `@` y declaraciones, se decide sobre los escapes decodificados y la hoja
  entera se revisa otra vez al final.
- **Rendimiento:** 50 KB se sanean en menos de 100 ms (SC-5407).

**Decisiones propias que la spec no fijaba.**
- **Enlaces que quedan:** salen con `target="_blank"`, y el `sandbox` sin `allow-popups` los bloquea (P-5403).
- **Fuentes y entidades:** se permiten las fuentes en `data:font/`, que la CSP también deja. Una entidad con nombre
  poco común se ve escrita.
- **Partes del documento:** `noscript` y las etiquetas desconocidas pierden la etiqueta y conservan el texto. `title`
  se va con su contenido.
- **Iframes fuera del orden de Tab** (`tabindex="-1"`). Cuando el foco entra a un documento aislado, la página no puede
  pintarle el anillo (WCAG 2.4.7). Lo que muestra el visor también se lee como «HTML saneado» en la caja de cristal.
- **El foco después del permiso de Gemini.** Al aceptarlo, el botón desaparece y el foco quedaba en `<body>`. Con la
  sección nueva, el siguiente Tab saltaba la captura. Ahora la zona de captura toma el foco si estaba perdido. El
  recorrido con teclado de la A8 (x5) pasa en ES y EN.
- **El bloque sin JavaScript** trae el borrador de ejemplo y, en un `<details>`, los siete ataques con lo que les
  quita el saneador.
- **El resumen de la tarjeta** suma el visor al final. Mini Cherced corta cada resumen en 80 caracteres, así que su
  mapa no crece: no se pasó del tope.

**Lo que mostró el navegador** (SC-5405), cargando los siete ataques sin saneador, solo con el `sandbox` y la CSP:
- ningún script corrió, ningún diálogo apareció y el título de la página no cambió;
- Chromium intentó tres pedidos y la CSP bloqueó los tres: la imagen del `onerror`, el `@import` y el
  `background-image` en línea. Ninguno tuvo respuesta;
- la `meta refresh` y el `iframe` anidado ni siquiera lo intentaron;
- con el saneador, el visor no intenta ningún pedido.

En WebKit, la `meta refresh` cruda dentro del `sandbox` tampoco navegó.

**Pruebas.**
- **Unitarias:** 73 en `tests/unit/visor`, más `tests/unit/x0`, `tests/unit/p7` y `tests/unit/agent` en verde.
  Lint y typecheck en verde.
- **El e2e propio:** 11 pruebas en `desktop-chromium`, `mobile-chromium` y `no-js`.
- **Los e2e compartidos:** el de profesiones y el del AI Lab, en `desktop-chromium` con un worker y en `no-js`. Con
  cuatro workers contra `next dev`, el del AI Lab se pasa de sus 30 s de espera: es carga del entorno, no del cambio.

**Revisión a mano.** Se hizo en `next dev --webpack`, en el puerto 3154, sin llaves y con la base en memoria:
- **Capturas:** del celular a 390×844, en Chromium y WebKit: la galería, el formulario con la caja abierta, el
  borrador, el pegado y la tarjeta sin JavaScript;
- **Desborde:** ninguno, y las comprobaciones en vivo en verde;
- **Red:** ningún pedido a `atacante.example`;
- **Captura por elemento en Chromium:** deja vacío el iframe aislado, que corre en otro proceso. El contenido sí se
  pinta, como confirman la captura de la pantalla y el texto leído dentro del frame.

**Pendiente del integrador.**
- Registrar `visorStation` en `content/ailab/route/index.ts` y sumar `route.evidence.visor-attack` a
  `content/i18n/{es,en}/route.json` (T5404). El texto está en `VISOR_EVIDENCE_TEXT`.
- Revisar los dos commits `base(054)`.
- **README y sitemap:** no cambian, porque no hay rutas públicas ni variables nuevas.

**Pendiente del autor.**
- Confirmar o cambiar P-5401 a P-5408. Las que más pesan:
  - P-5403, los enlaces que no navegan;
  - P-5405, sin modo «sin saneador» en pantalla;
  - P-5402, el tope de 50 KB.
- Decidir si los iframes del visor deben poder recibir el foco con Tab. Hoy no lo reciben, por el anillo de foco que
  la página no puede pintar.
