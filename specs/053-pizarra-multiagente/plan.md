# Plan de implementación: 053 — Pizarra multiagente con concurrencia optimista

**Línea**: L12, ola 4 | **Fecha**: 29 de noviembre de 2026 | **Spec**: [spec.md](./spec.md)

## Resumen

La 053 construye una simulación determinista en el navegador:
- **La API:** una función pura que recibe un pedido HTTP (método, ruta, encabezados y cuerpo) y el almacén, y devuelve
  la respuesta y el almacén nuevo. Tiene dos modos: sin versiones y con versiones (`ETag`, `If-Match` e
  `If-None-Match`).
- **Los agentes:** tres generadores que leen, piensan y escriben según su guion. Un planificador de eventos con tiempo
  simulado los intercala con una semilla.
- **La pantalla:** la tarjeta `A14` del AI Lab, con el interruptor de modo, la semilla, la pizarra, los contadores, la
  caja de cristal y el bloque «Para pegar». Sin JavaScript, un bloque estático renderizado en el servidor.

## Contexto técnico

- **Lenguaje**: TypeScript estricto, Next.js 16 con App Router y React 19.
- **Dependencias**: ninguna nueva. Ni siquiera `zod`: el cuerpo de una tarjeta se valida con una función propia de
  pocas líneas, para no sumar peso al cliente.
- **Almacenamiento**: ninguno. El almacén de la API vive en la memoria de la página, y la corrida se recalcula de la
  semilla. Nada va al almacenamiento del navegador.
- **Pruebas**:
  - Vitest para el contrato de la API, los `ETag`, el generador de números, los agentes, el motor, la determinación por
    semilla, la tarjeta y el bloque sin JavaScript.
  - Un archivo e2e de Playwright en escritorio, 390×844 y sin JavaScript.
- **Plataforma**: el navegador del visitante. El servidor solo renderiza el bloque sin JavaScript con el mismo motor.
- **Metas de rendimiento**:
  - una corrida completa en menos de 50 ms en Node (SC-5307);
  - el motor y la pantalla, cargados de forma diferida al abrir la tarjeta, como las demás demos.
- **Restricciones**:
  - Principio VIII: sin servidor, sin colecciones y sin llaves.
  - FR-4102: todo ficticio.
  - FR-4110: sin gastar API.

## Verificación de la constitución

| Principio | Cómo se cumple |
|---|---|
| **I. Evolución** | Es una tarjeta nueva en un tema que ya existe. No toca secciones aprobadas ni rutas públicas |
| II. Glass sobre movimiento | Usa los tokens del AI Lab (`--cw-glass-border`, `--cw-graphic-accent`, `--cw-danger`) y respeta `prefers-reduced-motion`: sin animaciones de entrada, la reproducción sigue |
| **III. Seguridad** | No hay entradas al servidor ni datos del visitante. La semilla se valida y se acota en el cliente. La API valida el cuerpo y las precondiciones como lo haría un servidor |
| IV. Contenido como datos | El guion, las tarjetas y los aportes son contenido tipado y bilingüe. El bloque sin JavaScript se renderiza en el servidor. Nada se guarda en el navegador |
| V. Rendimiento y accesibilidad | Carga diferida. Controles nativos (`fieldset` con radios, `input type="number"` y botones). La caja de cristal es un `role="log"` con `aria-live="polite"`. Los estados y las pérdidas se dicen con texto, no solo con color |
| VI. Calidad | Pruebas primero en el contrato de la API y en el motor. Las propiedades (cero pérdidas con versiones, determinación) se prueban en 200 semillas |
| **VII. Líneas exclusivas** | Solo toca sus rutas propias. Lo compartido va en commits `base(053):` aparte, para el integrador |
| **VIII. Simplicidad** | Sin servidor, sin worker, sin dependencias, sin llaves y sin almacenamiento. Una función pura y un planificador |

## Rutas propias de la línea

| Ruta | Qué va |
|---|---|
| `lib/ailab/pizarra/**` | `model.ts` (tipos, constantes y validación del cuerpo), `etag.ts`, `api.ts`, `random.ts`, `agents.ts` (intenciones y programas), `engine.ts` (planificador, eventos, contadores y estado por paso) y `run.ts` (corrida por defecto y resumen) |
| `content/ailab/pizarra/**` | `scenario.ts` (tarjetas, aportes, guiones y tiempos), `paste.ts` (el bloque «Para pegar») y `station.ts` (la estación y su texto de evidencia) |
| `components/ailab/pizarra/**` | `PizarraStage.tsx`, `Board.tsx`, `Timeline.tsx`, `Counters.tsx`, `Compare.tsx`, `Paste.tsx`, `PizarraNoscript.tsx`, `copy.ts` y `Pizarra.module.scss` |
| `content/i18n/{es,en}/pizarra.json` | Los textos de la interfaz |
| `tests/unit/pizarra/**` | Las pruebas unitarias |
| `tests/e2e/pizarra.spec.ts` | La prueba e2e |

## Enmiendas a archivos compartidos

Van en commits `base(053):` aparte, para que el integrador las revise. El registro de estaciones de la ruta
(`content/ailab/route/index.ts`) no se toca: lo hace el integrador.

**Antes del código (Fase 0):**

1. `content/types.ts`: sumar `'A14'` al final de `LAB_EXPERIMENT_IDS`.
2. `content/ailab/catalog.ts`: entrada `A14` en el tema `agents`, estado `experiment`, `runsIn: 'browser'`, entradas
   ratón, teclado y toque, sesión de simulación de 1 minuto, sin límite, sin descargas, flujo de tres pasos y tres
   tarjetas de decisión; al final de `labCatalog`.
3. `content/i18n/{es,en}/ailab.json`: `ailab.a14.title`, `ailab.a14.summary` (menos de 80 caracteres, por el mapa de
   Mini Cherced) y `ailab.a14.privacy`.
4. `lib/i18n/config.ts`, `lib/i18n/server.ts` y `tests/contract/signatures.ts`: el namespace `pizarra`, con
   `content/i18n/{es,en}/pizarra.json` de arranque (ruta propia).
5. `tests/unit/x0/catalog.test.ts`, `tests/unit/x0/shell.test.ts` y `tests/e2e/x0/ai-lab.spec.ts`: de 24 a 25
   tarjetas, 13 en el navegador.

**Cuando exista el componente (otro commit `base(053):`):**

6. `components/ailab/shell/demos/l12-pizarra.ts` y su import en `components/ailab/shell/demos/index.ts`:
   `A14: labDemo(() => import('@/components/ailab/pizarra/PizarraStage'))`.
7. `components/ailab/shell/LabPage.tsx`: `labNoscriptBlock` devuelve `<PizarraNoscript lang={lang} />` para la `A14`.
8. `content/ailab/catalog.ts`: el fragmento de código de la `A14`, tomado tal cual de `lib/ailab/pizarra/api.ts`.
9. `tests/unit/x0/shell.test.ts`: los bloques sin JavaScript pasan de `['O1']` a `['O1', 'A14']`.

**Del integrador, al integrar:**

- la estación en `content/ailab/route/index.ts` y su texto de evidencia (`route.evidence.pizarra-conflicts`) en
  `content/i18n/{es,en}/route.json`, desde `PIZARRA_EVIDENCE_TEXT`;
- la etiqueta y la nota de la enmienda en el plan de la 041;
- la línea de la `A14` en el README, si el README lista las tarjetas.

## Contratos

**Consume:**

| Contrato | De | Uso |
|---|---|---|
| `LabDemoProps`, `labDemo` y el registro de demos | Shell del AI Lab (003) | Montar la tarjeta |
| Ranura `noscript` de `LabCardView` y `labNoscriptBlock` | 049 (pulido) | El bloque sin JavaScript |
| `RouteStation` y `routeStationSchema` | 042 | La estación |
| `CopyButton` | El blog | Copiar el bloque «Para pegar» |
| `Button` y los tokens `--cw-*` | Sistema de diseño | Controles y estilos |

**Produce:**

- **La API:**
  ```
  PizarraRequest = {
    method: string,
    path: string,
    headers?: { 'if-match'?: string, 'if-none-match'?: string },
    body?: unknown
  }
  PizarraResponse = {
    status: 200 | 201 | 400 | 404 | 405 | 409 | 412 | 428,
    headers: { 'content-type': 'application/json', etag?, location?, allow? },
    body: PizarraCardBody | { tarjetas: PizarraCardBody[] } | PizarraErrorBody
  }
  PizarraCardBody = { id, estado, aportes: { id, autor }[], autor, version? }
  PizarraErrorBody = { error: { code, message }, current?: PizarraCardBody }
  ```
  - Rutas: `/pizarra/tarjetas` (solo `GET`) y `/pizarra/tarjetas/{id}` (`GET` y `PUT`).
  - `version` y `ETag` solo con versiones. El `ETag` es fuerte: `"3"`.
  - Códigos de error estables: `not_found`, `method_not_allowed`, `invalid_body`, `invalid_precondition`,
    `precondition_required`, `precondition_failed` y `version_conflict`.
- **El motor:** `runPizarra({ mode, seed, scenario? })` devuelve `{ mode, seed, events, final, counters }`. Cada evento
  trae su tiempo simulado, su agente, el intercambio o el paso local, y la pizarra después.
- **La estación:** `pizarraStation` y `PIZARRA_EVIDENCE_TEXT`, con el contrato de la 042.

**El mismo contrato en un servidor (lo pide la spec):** una ruta `app/api/pizarra/tarjetas/[id]/route.ts` haría lo
mismo que `api.ts`, con dos cambios:
- la escritura condicionada sería una sola operación de la base, por ejemplo
  `updateOne({ _id, version }, { $set: tarjeta, $inc: { version: 1 } })`; si no encuentra el documento, alguien escribió
  antes y la ruta responde 409 con lo que haya;
- crear con `If-None-Match: *` sería un `insertOne` que falla con clave duplicada y responde 412.

Las pruebas del contrato pasarían igual contra `fetch`.

## Decisiones de diseño

| Decisión | Por qué | Qué se sacrifica |
|---|---|---|
| 409 con el estado actual para una versión vieja (P-5302) | Lo pidió el autor, y el cuerpo con el estado actual le ahorra al agente una lectura para mezclar. Kubernetes responde igual (409) cuando la versión del objeto es vieja | Un cliente HTTP genérico espera 412 para un `If-Match` fallido. El contrato lo documenta, y el 412 queda para crear lo que ya existe y para `If-Match` sobre lo que no existe |
| Reemplazar la tarjeta entera (`PUT`), sin `PATCH` | Leer, modificar y escribir el recurso entero es la forma clásica de la actualización perdida, y la que hace visible la pérdida | Con `PATCH` por campo habría menos choques; la demo no lo muestra |
| Tiempo simulado con una semilla, no el reloj | La misma semilla da la misma secuencia, así que una prueba fija el resultado, y el resultado no depende del equipo | No hay concurrencia real del navegador: es un modelo del sistema, y la pantalla lo dice |
| Un generador de números propio por agente | Cada agente saca sus tiempos de su propia secuencia, así que los dos modos arrancan con el mismo calendario hasta el primer choque | Tras un 409 los calendarios divergen, como en la vida real |
| La pérdida se mide sobre el estado de la pizarra | Es una definición que se puede comprobar: confirmada por la API y ausente de la pizarra | Un aporte que vuelve sin versiones hace bajar el contador; la línea lo explica |
| Sin worker, en la memoria de la página (P-5304) | La corrida cuesta milisegundos; un worker agrega un archivo, un protocolo y un estado de carga | Nada: si el escenario creciera mucho, el motor ya es puro y se movería tal cual |
| El bloque sin JavaScript se calcula en el servidor con el mismo motor | Cero archivos grabados que se desfasen del código | El servidor importa el motor al renderizar el AI Lab; pesa pocos KB y no llega al cliente |
| Interruptor más tabla lado a lado (P-5303) | Dos pizarras no caben en 390 px; la tabla da la comparación de un vistazo | La corrida detallada se ve de a un modo |

## Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Una semilla no muestra ningún conflicto | Medio | La creación doble de «Resumen» choca en todas las semillas, y la semilla por defecto se elige por su historia (P-5306). Las pruebas fijan su resultado |
| El 409 en vez del 412 confunde a un revisor de HTTP | Bajo | La decisión, el contrato y el bloque «Para pegar» dicen que HTTP también admite 412 |
| La tarjeta nueva pasa el tope de la instrucción de Mini Cherced | Bajo | Resumen de menos de 80 caracteres, sin subir `KNOWLEDGE_MAX_CHARS`. Se corre `tests/unit/agent` y se anota cuánto se pasa |
| La línea de tiempo larga cansa en el celular | Medio | Reproducción a unos 4 pasos por segundo, caja con altura máxima y desplazamiento propio, y la frase final con el resultado |
| Alguien lee la simulación como concurrencia real | Bajo | La tarjeta dice «agentes simulados» y «tiempo simulado» en pantalla y en la ficha |

## Validación

- `npx vitest run tests/unit/pizarra`, más `tests/unit/x0`, `tests/unit/p7`, `tests/unit/agent` y
  `tests/unit/professions` por los archivos compartidos.
- `npm run lint` y `npm run typecheck`.
- `npx playwright test tests/e2e/pizarra.spec.ts` en `desktop-chromium`, `mobile-chromium` y `no-js`, y
  `tests/e2e/x0/ai-lab.spec.ts` por el orden de las tarjetas.
- Revisión a mano en `next dev --webpack` en el puerto 3153, con capturas de 390×844 en Chromium y WebKit.
- Nunca la suite exhaustiva.

## Seguimiento de complejidad

Sin violaciones de la constitución.
