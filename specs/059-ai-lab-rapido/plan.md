# Plan de implementación: 059 — El AI Lab rápido con 25 tarjetas

**Línea**: L18, ola 6 | **Fecha**: 2 de diciembre de 2026 | **Spec**: [spec.md](./spec.md) | **Base**: etiqueta
`041-base-ola6` | **Estado**: provisional

## Resumen

Tres cambios, todos justificados por la línea base:
1. **`content-visibility: auto` por tarjeta, en una columna.** Por debajo de 992 px, una tarjeta cerrada y lejos de la
   pantalla no pinta su contenido. Lo activa un componente del cliente después del primer pintado con las fuentes, y
   cada tarjeta guarda su alto exacto con `contain-intrinsic-size: auto`. Así la página no cambia de alto ni de lugar.
2. **`zod` fuera del cliente.** Las constantes y `downloadDetail` del registro de eventos pasan a un módulo sin `zod`;
   el esquema se queda en `events.ts`, que las reexporta para la ruta del servidor.
3. **El e2e pesado, lo justo.** Si alguna prueba sigue lenta solo por el tamaño de la página, se ajusta sin subir
   límites y sin perder lo que comprueba.

## Contexto técnico

- **Lenguaje:** TypeScript estricto, Next.js 16.4.6 con App Router y React 19, Sass con CSS Modules.
- **Dependencias:** ninguna nueva.
- **Medición:** `specs/059-ai-lab-rapido/medir.mjs`, con Playwright (Chromium) contra `next start`. Usa la Event Timing
  API, `PerformanceObserver` (LCP, CLS y tareas largas), los recursos de la página y `Performance.getMetrics` del CDP
  (`ThreadTime`, `ScriptDuration`, `LayoutDuration` y `RecalcStyleDuration`). Freno de CPU con
  `Emulation.setCPUThrottlingRate`.
- **Capturas:** un script de Playwright con la página completa y tramos de scroll de tres cuartos de pantalla; el fondo
  animado se oculta y las animaciones se congelan, igual en los dos builds. La comparación es píxel a píxel.
- **Build:** Turbopack no sigue el junction de `node_modules` del worktree. El build se hace desde el checkout
  principal, sobre un worktree temporal y separado dentro de él (`.worktrees/`, ignorado), con `next build <carpeta>` y
  `next start <carpeta> --port 3158`. El de antes queda en `041-base-ola6` y el de después en el último commit de la
  línea; los dos se borran al terminar.
- **Pruebas:** Vitest para el activador y el grafo de imports; Playwright para el e2e del AI Lab, en
  `desktop-chromium`, `mobile-chromium` y `no-js`, contra el build de producción.

## Verificación de la constitución

| Principio | Cómo se cumple |
|---|---|
| **I. Evolución, no reemplazo** | Nada cambia de aspecto ni de lugar. Las capturas de antes y después lo prueban |
| II. Glass sobre movimiento | Mantiene el glass, la flotación y el barrido. Menos capas por cuadro dejan más hilo al fondo animado |
| **III. Seguridad real** | No toca entradas ni datos. El esquema que valida los eventos sigue en el servidor, igual |
| IV. Contenido como datos | El contenido sigue renderizado en el servidor y completo en el DOM; sin JavaScript nada cambia |
| V. Rendimiento y accesibilidad | Es el objetivo: menos trabajo por cuadro y un INP menor en el celular. El contenido que no se pinta sigue en el árbol de accesibilidad y en la búsqueda |
| VI. Calidad verificable | Medición antes y después con el mismo método, capturas comparadas, pruebas del activador, del grafo de imports y del e2e |
| **VII. Propiedad exclusiva** | Solo toca `components/ailab/shell/**`, sus pruebas y la spec. La enmienda de `lib/ai/lab/` va en un commit `base(059):` aparte |
| **VIII. Simplicidad operativa** | Sin dependencias, servicios ni variables. Una regla de CSS y un componente de 40 líneas |

No hay violaciones que justificar.

## Rutas propias de la línea

| Ruta | Qué va |
|---|---|
| `components/ailab/shell/lazy.ts` | El activador: espera las fuentes y dos cuadros, pone el atributo, lo quita y lo vuelve a poner si cambia el ancho |
| `components/ailab/shell/LabLazy.tsx` | El componente del cliente que arranca el activador sobre la página |
| `components/ailab/shell/LabPage.tsx` | Monta `LabLazy` dentro de la página |
| `components/ailab/shell/LabCard.module.scss` | `contain-intrinsic-size: auto` y `content-visibility: auto` en `.card`, en pantalla, por debajo de `lg` y solo con el atributo |
| `components/ailab/shell/LabTry.tsx` | Importa `downloadDetail` del módulo sin `zod` |
| `tests/unit/x0/lazy.test.ts` | El activador con un entorno de prueba y la regla de CSS |
| `tests/unit/x0/bundle.test.ts` | El grafo de imports estáticos del shell: sin `zod` y sin el código de ninguna demo |
| `tests/e2e/x0/ai-lab.spec.ts` | Las pruebas nuevas y los ajustes justos |
| `specs/059-ai-lab-rapido/**` | La spec, el script de medición y sus resultados |

## Enmiendas a archivos compartidos

Van en un commit `base(059):` aparte, para que el integrador las revise solas:
1. `lib/ai/lab/event-rules.ts` (nuevo): `LAB_EVENTS_ENDPOINT`, `LAB_EVENT_DAYS`, `LAB_EVENTS_BATCH`,
   `LAB_EVENT_DETAIL` y `downloadDetail`, sin `zod`.
2. `lib/ai/lab/events.ts`: las reexporta y se queda con el esquema y `eventRecords`. Su API pública no cambia.
3. `lib/ai/lab/event-client.ts`: importa las constantes de `event-rules.ts`, y de `events.ts` solo el tipo.

No se toca el registro de estaciones (`content/ailab/route/index.ts`), ni `lib/ai/providers/**`, ni
`lib/ai/budget/**`, ni los catálogos o los textos.

## Contratos

**Consume:**

| Contrato | De | Uso |
|---|---|---|
| `data-cw-ailab` en la raíz de la página | X0 (shell) | Dónde pone el atributo el activador |
| `[data-cw-lab-try][data-phase='open']` | X0 (`LabTry`) | Excluir la tarjeta con su demo abierta |
| `bp.down(lg)` y `bp.up(lg)` | `styles/_breakpoints.scss` | La misma frontera de la grilla de dos columnas |
| `labEvent` y `downloadDetail` | `lib/ai/lab/` | El registro de eventos del laboratorio |

**Produce:**
- `data-cw-ailab-lazy` en la raíz de la página: con él, las tarjetas en una columna dejan de pintar lo lejano.
- `LAB_LAZY_ATTRIBUTE` y `startLabLazy(root, env)` en `components/ailab/shell/lazy.ts`.
- `lib/ai/lab/event-rules.ts`, el módulo del registro de eventos sin `zod`.

## Diseño

1. **Por qué por tarjeta y no por tema.** `content-visibility: auto` aplica siempre contención de pintura. En un tema,
   las sombras del glass y la flotación se salen de su caja y se recortarían; Chromium lo evita con
   `overflow-clip-margin`, pero WebKit no lo aplica a la contención de pintura (probado en Playwright). En una tarjeta
   cerrada nada se sale: la sombra es de la propia tarjeta, que la contención no recorta, y el anillo de foco (5 px)
   queda dentro de su relleno (20 px o más).
2. **Por qué solo en una columna.** La contención de layout hace que la tarjeta deje de ser un subgrid. En una columna
   da igual: la tarjeta ocupa sus cinco filas con el mismo espacio entre ellas. En dos columnas, las dos tarjetas de una
   fila dejarían de alinear sus partes.
3. **Por qué después del primer pintado.** Con un alto estimado, la página cambiaría de alto y los tramos de scroll
   quedarían en otra posición. `contain-intrinsic-size: auto` guarda el alto de cada tarjeta mientras se pinta, así que
   el activador espera `document.fonts.ready` y dos cuadros, y recién ahí pone el atributo. Sin JavaScript, nada cambia.
4. **El ancho.** Al cambiar el ancho, las tarjetas lejanas guardarían un alto viejo. El activador quita el atributo,
   espera dos cuadros para que se pinten y guarden su alto, y lo vuelve a poner. Ignora los cambios solo de alto, como
   los de la barra del navegador del celular.
5. **La tarjeta abierta.** `:not(:has([data-cw-lab-try][data-phase='open']))` deja fuera la tarjeta con su demo abierta,
   que puede tener contenido que se sale o que se ubica fijo. Un navegador sin `:has()` descarta toda la regla.
6. **`zod`.** `LabTry` importa `downloadDetail` y `labEvent`. Los dos llegaban a `events.ts`, que construye el esquema
   de `zod` al cargar, y ningún empaquetador puede quitar un `z.object()` del nivel del módulo. Con las constantes en
   un módulo aparte, `events.ts` solo lo importa la ruta del servidor.

## Decisiones de diseño

| Decisión | Por qué | Qué se sacrifica |
|---|---|---|
| Activar después del primer pintado | El alto de cada tarjeta es exacto: ni la página ni los tramos de scroll cambian | El primer layout de la carga cuesta lo mismo que hoy |
| Solo por debajo de 992 px | El subgrid de dos columnas se rompe con la contención de layout | El escritorio no gana trabajo por cuadro |
| Por tarjeta y no por tema | WebKit recortaría las sombras en el borde del tema | Cada tarjeta lejana sigue siendo una capa por su flotación |
| No quitar la flotación de las tarjetas lejanas | Bajaba la CPU por cuadro un 7 % más, pero tocaba el atributo de `GlassSurface` desde JavaScript | Unas capas más por cuadro |
| No precargar la demo antes del toque | El código de la demo ya empieza a bajar en el mismo render del clic; adelantarlo al `pointerdown` ganaba poco y podía evaluar demos que el visitante no abre | Unas decenas de milisegundos en «demo lista» |
| Medir alternando los dos builds | La laptop está compartida y el ruido de una corrida a otra pasa del doble | Más tiempo de medición |

## Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Una tarjeta lejana cambia de alto mientras no se pinta (por ejemplo, «Borrar» quita un aviso) | Bajo | Su alto se corrige al acercarse, y el anclaje del scroll de Chromium y WebKit sostiene lo que se ve |
| Una demo pone algo fijo o que se sale de la tarjeta | Medio | La tarjeta abierta queda fuera de la regla |
| El ruido de la máquina tapa la mejora | Medio | Mediana de corridas alternadas y una medida de CPU por cuadro que no depende de la espera |
| axe deja de ver contraste en tarjetas que no se pintan en el celular | Bajo | Escritorio no cambia y sigue revisando toda la página |
| Turbopack no compila desde el worktree con junction | Medio | Build desde el checkout principal sobre un worktree temporal, como en la integración |
| Un navegador no imprime el contenido que no se pinta | Medio | La regla vive dentro de `@media screen`: al imprimir, todas las tarjetas se pintan |
| WebKit, con su anclaje del scroll, corrige la flotación de una tarjeta cada vez que otra entra o sale de la zona pintada | Bajo | Medido: 1 px como mucho al hacer scroll, y los enlaces directos a una tarjeta caen igual que antes (P-5907) |

## Validación

- `npx vitest run tests/unit/x0`, más las pruebas de lo compartido que se toque.
- `npm run lint` y `npm run typecheck`.
- `npx playwright test tests/e2e/x0/ai-lab.spec.ts` con los procesos por defecto, contra el build de producción en el
  puerto 3158, en `desktop-chromium`, `mobile-chromium` y `no-js`.
- La medición alternada de los dos builds y la comparación de capturas.
- Revisión a mano en el celular (390×844) en Chromium y WebKit.
- `node scripts/check-private-names.mjs --base 041-base-ola6 --list …` con el diff en cero.

## Seguimiento de complejidad

Sin violaciones de la constitución.
