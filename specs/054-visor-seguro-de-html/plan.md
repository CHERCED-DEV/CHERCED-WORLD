# Plan de implementación: 054 — Visor seguro del HTML que genera la IA

**Línea**: L14, ola 4 | **Fecha**: 29 de noviembre de 2026 | **Spec**: [spec.md](./spec.md) | **Base**:
[024](../024-captura-a-componentes/spec.md) | **Estado**: provisional

## Resumen

La 054 hace crecer la A8 sin tocar su análisis:
- `draftFromShot` convierte el árbol en un borrador HTML, con el escape adentro;
- `sanitizeHtml` reescribe cualquier HTML con una lista permitida y devuelve lo que quitó;
- `visorDocument` envuelve el resultado en un documento con su CSP, que entra a un `iframe` con `sandbox=""` por
  `srcdoc`.

En la tarjeta suman el borrador (debajo del resultado), la galería de ataques, el pegado de HTML, la caja de cristal y
las descargas. Sin JavaScript, la tarjeta pinta desde el servidor el borrador de ejemplo y la galería saneada.

## Contexto técnico

- **Lenguaje:** TypeScript estricto, Next.js 16 con App Router y React 19.
- **Dependencias:** ninguna nueva. El saneador es propio: no hay `DOMParser` en el servidor, y la versión sin
  JavaScript lo necesita ahí. Una biblioteca como DOMPurify pediría jsdom en el servidor.
- **Almacenamiento:** ninguno. Lo pegado vive en la memoria de la página.
- **Pruebas:**
  - Vitest para el escape, el borrador, el saneador (HTML, URL y CSS), el documento del visor, los ataques, la
    estación y el render de los componentes;
  - un e2e propio en `desktop-chromium`, `mobile-chromium` y `no-js`.
- **Metas de rendimiento:** sanear 50 KB en 100 ms o menos (SC-5407). El borrador y el saneo corren al pedirlos, no en
  cada tecla.
- **Restricciones:**
  - sin Gemini nuevo (FR-5416);
  - todo ficticio, con dominios `.example`;
  - sin gasto en pruebas.

## Verificación de la constitución

| Principio | Cómo se cumple |
|---|---|
| **I. Evolución, no reemplazo** | Crece dentro de la A8: el análisis, el árbol, el bosquejo, los huecos y la descarga del JSON siguen iguales. No hay tarjeta nueva ni se reordena nada |
| II. Glass sobre movimiento | Usa los tokens y patrones `cw-*` de la tarjeta. El visor es una superficie sólida clara, como una vista previa, dentro de la tarjeta de vidrio |
| **III. Seguridad real** | Es la razón de la spec: saneador con lista permitida, `iframe` con `sandbox` vacío, CSP propia y escape en el borrador. Lo pegado no sale del navegador. Las guardas viven en el código, no en un prompt |
| IV. Contenido como datos | Los ataques y la estación son contenido tipado y bilingüe. Sin JavaScript, el borrador y la galería saneada se pintan desde el servidor. Nada va al almacenamiento del navegador |
| V. Rendimiento y accesibilidad | El visor tiene `title`, el saneo se anuncia con `aria-live` y todo se opera con teclado. El bloque sin JavaScript no se vuelve DOM cuando hay JavaScript |
| VI. Calidad verificable | Pruebas primero en el escape y el saneador; cada ataque se prueba en la función, en el visor y en el navegador (FR-5418) |
| **VII. Propiedad exclusiva** | Solo toca las rutas de la línea. Lo compartido va en commits `base(054):` aparte |
| **VIII. Simplicidad operativa** | Sin servidores, rutas de API, variables, colecciones ni dependencias nuevas. Corre en el navegador |

No hay violaciones que justificar.

## Rutas propias de la línea

| Ruta | Qué va |
|---|---|
| `lib/ailab/visor/**` | `types.ts`, `escape.ts`, `entities.ts`, `url.ts`, `css.ts`, `sanitize.ts`, `document.ts` (CSP, `sandbox`, documento y peso), `view.ts` (sanear, envolver y pesar) y `draft.ts` |
| `components/ailab/visor/**` | `copy.ts`, `VisorFrame.tsx`, `LiveVisor.tsx` (el visor con sus comprobaciones en vivo), `VisorGlass.tsx`, `VisorGallery.tsx`, `VisorPaste.tsx`, `VisorLab.tsx`, `DraftPanel.tsx`, `VisorNoscript.tsx` y `Visor.module.scss` |
| `content/ailab/visor/**` | `attacks.ts` (los siete ataques) y `station.ts` (la estación y el texto de su evidencia) |
| `components/ailab/shot/**` | `ShotStage.tsx`: el borrador debajo del resultado y la sección del visor, sin quitar nada |
| `content/i18n/{es,en}/visor.json` | Los textos del visor y del borrador. La A8 tiene sus textos dentro del componente, así que el visor estrena archivo |
| `tests/unit/visor/**` | Las pruebas unitarias |
| `tests/e2e/visor.spec.ts` | El e2e |

## Enmiendas a archivos compartidos

Van en commits `base(054):`, aparte, para que el integrador las revise.

1. **La ficha de la A8 en el catálogo:** `content/ailab/catalog.ts` y `content/i18n/{es,en}/ailab.json`.
   - El tercer paso del recorrido suma el borrador y el visor (el recorrido sigue en tres pasos, como pide la prueba
     del catálogo).
   - Una tarjeta de decisión nueva: «El saneador y el sandbox se suman».
   - Las entradas suman `text`, por el HTML pegado.
   - La privacidad dice que lo pegado no sale del navegador.
   - El resumen suma el visor al final. Mini Cherced corta cada resumen en 80 caracteres, así que su mapa no crece.
2. **El bloque sin JavaScript de la A8:** `labNoscriptBlock` en `components/ailab/shell/LabPage.tsx` devuelve
   `VisorNoscript` para la A8, en la ranura que abrió la 049. Las pruebas que fijaban «solo la O1» pasan a «la O1 y
   la A8»: `tests/unit/x0/shell.test.ts` y `tests/e2e/professions.spec.ts`.

**Sin namespace de i18n nuevo:** `visor.json` se importa directo, como `cotejo.json`, `gates.json` y `arena.json`, así
que `lib/i18n/config.ts`, `lib/i18n/server.ts` y `tests/contract/signatures.ts` no cambian.

**Del integrador, al integrar:**
- registrar `visorStation` en `content/ailab/route/index.ts` y su texto de evidencia en `content/i18n/{es,en}/route.json`
  (`route.evidence.visor-attack`);
- el README y el sitemap, si hace falta: la línea no agrega rutas públicas.

## Contratos

**Consume:**

| Contrato | De | Uso |
|---|---|---|
| `ShotResult`, `shotTree`, `simulatedShot` y `SHOT_GRID` | 024 | El árbol que se vuelve borrador, y el de ejemplo sin JavaScript |
| `uiPiece`, `NEW_PIECE` y las capas | 024 | El nombre y la capa de cada pieza en el borrador |
| `LabDemoProps` | Shell del AI Lab | La A8 sigue siendo la misma demo |
| Ranura `noscript` y `labNoscriptBlock` | 049 | El bloque sin JavaScript de la A8 |
| `RouteStation` | 042 | La estación |
| `formatBytes`, `downloadText`, `Button` y `ChoiceChips` | Existentes | Peso, descargas y controles |

**Produce:**

- `sanitizeHtml(input: string): { html: string; removed: VisorRemoval[] }`, con
  `VisorRemoval = { kind: VisorRemovalKind; detail: string }`. Los tipos son: `script`, `frame`, `object`, `handler`,
  `url`, `external`, `form`, `meta`, `base`, `link`, `css-url`, `css-import`, `css-other`, `foreign`, `document`,
  `element`, `attribute` y `comment`.
- `sanitizeCss(css, mode: 'sheet' | 'inline')`, `urlScheme(value)` y `decodeEntities(text)`.
- `draftFromShot(result, { lang, width?, height?, labels }): string`, un fragmento con su `<style>`.
- `visorDocument(fragment, { lang, title }): string`, `VISOR_CSP`, `VISOR_SANDBOX` (`''`), `VISOR_MAX_BYTES`
  (50.000) y `byteLength(text)`.
- `visorAttacks: readonly VisorAttack[]`, con `{ id, title, intent, html, expect: VisorRemovalKind[] }`.
- `visorStation: RouteStation` y `VISOR_EVIDENCE_TEXT`.
- Atributos `data-cw-visor-*` para el e2e y los eventos de descarga del laboratorio.

## Diseño del saneador

1. **Tokens.** Un tokenizador propio lee texto, etiquetas de apertura y de cierre, comentarios y `doctype`, con los
   atributos ya decodificados. El contenido de `script`, `style`, `iframe`, `xmp`, `noembed`, `noframes`, `title`,
   `textarea` y `plaintext` se lee como texto crudo hasta su cierre.
2. **Reescritura.** Ningún byte del original llega al navegador: el saneador escribe de nuevo cada etiqueta permitida,
   con el nombre en minúsculas, los atributos permitidos entre comillas dobles y todo `&`, `<`, `>` y `"` escapado.
   Si el tokenizador lee distinto que un navegador, eso solo cambia cómo se ve, nunca qué corre.
3. **Elementos.**
   - **Lista permitida:** texto, secciones, listas, tablas, imágenes, `details`, campos de formulario inertes y
     `style`.
   - **Fuera con su contenido:** `script`, los marcos, los objetos, `svg`, `math`, `template`, los medios y `title`.
   - **Sin etiqueta, con su contenido:** `form`, `html`, `head`, `body`, `noscript` y las desconocidas.
   - **Vacíos fuera:** `meta`, `base` y `link`.
4. **Atributos.**
   - Globales: `class`, `id`, `title`, `lang`, `dir`, `role`, `hidden`, `tabindex`, `style`, `aria-*` y `data-*`.
   - Por etiqueta: lo de tablas, listas, imágenes y campos.
   - `on*` sale siempre. Un `type="image"` sale del `input`.
5. **URL.** Se quitan los controles y espacios y se lee el esquema.
   - `a[href]` admite relativo, `#`, `http`, `https`, `mailto` y `tel`; el que no es `#` sale con
     `target="_blank" rel="noopener noreferrer"`, y el `sandbox` sin `allow-popups` lo bloquea.
   - `img[src]` admite solo `data:image/(png|jpeg|gif|webp|avif|svg+xml)`. Lo externo sale como `external`.
6. **CSS.** Se quitan los comentarios y se parte en reglas, reglas `@` y declaraciones, respetando comillas,
   paréntesis y llaves.
   - Cada declaración se decide sobre su versión con los escapes decodificados.
   - Sale la que trae una `url()` o un `image-set()` que no es `data:image` o `data:font`, `expression(`, `behavior`,
     `-moz-binding` o `javascript:`.
   - `@import` sale siempre.
   - `@media`, `@supports`, `@container`, `@layer` y `@keyframes` se revisan por dentro; las reglas `@` desconocidas
     salen.
   - Dentro de `<style>`, cada `<` se escribe `\3c `, así nadie cierra la etiqueta.

## Diseño del visor y del borrador

- **Documento:** `<!doctype html>`, la `meta` de la CSP primero, `referrer` en `no-referrer`, un estilo base y el
  fragmento saneado en el `body`.
- **`iframe`:** `sandbox=""`, `srcdoc`, `title` y alto fijo con desplazamiento interno. La página no se desplaza a lo
  ancho.
- **Comprobaciones en vivo:**
  - el atributo `sandbox` está vacío en el DOM;
  - el título de la página es el mismo al montar y después del `load` del `iframe`;
  - el documento trae la CSP y ningún `<script`.
- **Borrador:**
  - la cuadrícula de 32 columnas y 32 filas tiene `aspect-ratio` con el ancho y el alto de la captura (16:10 si no se
    conocen) y un ancho mínimo, así el texto se lee y el `iframe` se desplaza por dentro;
  - las cajas van en preorden, así cada hija queda encima de su padre;
  - las piezas nuevas van en amarillo y con línea punteada, como en el bosquejo.
- **Sin JavaScript:** `VisorNoscript` es un componente del servidor. Arma el borrador de `simulatedShot(lang)`, lo
  sanea y lo pinta en el mismo `iframe`, con un `<details>` que lista los siete ataques y lo que se quita de cada uno.

## Decisiones de diseño

| Decisión | Por qué | Qué se sacrifica |
|---|---|---|
| Saneador propio con lista permitida y reescritura | Corre igual en el navegador y en el servidor, sin dependencias, y la reescritura hace que el navegador nunca lea el original | No cubre todo HTML: lo que no está en la lista, sale |
| `sandbox` vacío y CSP, además del saneador | Cada capa cubre lo que la otra podría dejar pasar: un error del saneador no corre sin `allow-scripts`, y una `meta refresh` que algún motor permita en un `sandbox` ya no llega | Ni siquiera el CSS de animaciones con JavaScript puede correr |
| Enlaces a ventana nueva bloqueada | El visor no navega y no hace pedidos al hacer clic | Los enlaces se ven, pero no se pueden seguir desde el visor |
| Galería y pegado fuera del permiso de Gemini | No envían nada; pedir el permiso sería pedir de más | La tarjeta muestra el permiso de Gemini y, debajo, el visor |
| Sin modo «sin saneador» en la pantalla | Mostrar el original en vivo invita a confundir qué protege a quién | La prueba de que el `sandbox` solo aguanta vive en el e2e y en la caja de cristal |
| Textos del visor en su propio JSON importado directo | Sin namespace nuevo no hay archivos compartidos de i18n que enmendar | `getDictionary` no los ve; no los necesita |
| Iframes del visor fuera del orden de Tab (salió al construir) | Cuando el foco entra a un documento aislado, la página no puede pintarle el anillo y el foco parece perderse | Con el teclado no se recorre por dentro la maqueta; se lee como «HTML saneado» en la caja de cristal |
| La zona de captura toma el foco si quedó en `<body>` (salió al construir) | Al aceptar el permiso de Gemini, el botón desaparece y, con la sección del visor al lado, el siguiente Tab saltaba la captura | Ninguno: solo actúa cuando el foco ya estaba perdido |

## Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Un vector que el saneador no conoce | Alto | Lista permitida en vez de lista negra, reescritura completa y el `sandbox` con la CSP como segunda capa; el e2e carga los ataques sin saneador para probar esa capa |
| Diferencias entre navegadores con la `meta refresh` en un `sandbox` | Medio | El saneador la quita siempre, y los dominios `.example` no resuelven |
| La tarjeta de la A8 se alarga demasiado en el celular | Medio | La caja de cristal va cerrada por defecto, el código del ataque se desplaza por dentro y el visor tiene alto fijo |
| El bloque sin JavaScript pesa en el HTML de la página | Bajo | Un solo borrador de unos 8 KB, dentro de `<noscript>`; con JavaScript no se vuelve DOM |
| Pruebas compartidas que fijaban «solo la O1» | Bajo | Se enmiendan en el mismo commit `base(054):` que suma la A8 |

## Validación

- `npx vitest run tests/unit/visor`, más `tests/unit/x0` (catálogo y shell), `tests/unit/p7` (i18n) y
  `tests/unit/agent` (el tope de Mini Cherced).
- `npm run lint` y `npm run typecheck`.
- `next dev --webpack` en el puerto 3154, sin llaves y con la base en memoria, y el e2e propio con
  `E2E_PORT=3154 E2E_REUSE_SERVER=1` en `desktop-chromium`, `mobile-chromium` y `no-js`; también el e2e de
  profesiones, por la enmienda.
- Capturas del celular a 390×844 en Chromium y WebKit.
- `node scripts/check-private-names.mjs --base 041-base-ola4c --list …` con el diff en cero.

## Seguimiento de complejidad

Sin violaciones de la constitución.
