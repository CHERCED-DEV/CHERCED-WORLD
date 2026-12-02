# Plan de implementación: 052 — Así se construye

**Línea**: L11, ola 4 | **Fecha**: 29 de noviembre de 2026 | **Spec**: [spec.md](./spec.md)

## Resumen

La 052 es una página del servidor que lee un solo archivo versionado, `content/fabrica/datos.json`.

- **Recolector:** `scripts/fabrica-datos.mjs` corre en local, como el historial de la 045. Lee los `.md` versionados de
  `specs/`, la constitución, el registro de aprobaciones, `package.json`, las etiquetas y los merges de git, y corre
  `cotejo-core` sobre cada `spec.md`, con la versión instalada. Guarda datos crudos y limpios, sin estados calculados.
- **Lógica:** `lib/fabrica/` valida el archivo con Zod y calcula lo que se muestra: el estado de cada spec con el
  clasificador de la 045, las olas con sus duraciones y los totales de Cotejo. Todo es puro y se prueba sin git.
- **Página:** `app/[lang]/asi-se-construye/page.tsx` arma las secciones con componentes de servidor de
  `components/fabrica/`: el diagrama en SVG, el método, las olas, las pruebas, el inventario, Cotejo y los enlaces.
  No agrega componentes de cliente; usa el `SectionNav` que ya usa `/ingenieria`.

## Contexto técnico

- **Lenguaje**: TypeScript estricto, Next.js 16 con App Router y React 19. El recolector es un módulo de Node 22
  (`.mjs`), como `scripts/engineering-metrics.mjs`.
- **Dependencias**: ninguna nueva. `cotejo-core` ya está en `package.json` (lo importa solo el recolector) y `zod`
  valida el archivo.
- **Almacenamiento**: el archivo de datos versionado. No hay colecciones, variables de entorno ni llaves.
- **Pruebas**:
  - Vitest para el esquema, el estado de las specs, las olas, los totales de Cotejo, la estación y el recolector sobre
    un repo de prueba en una carpeta temporal.
  - Un archivo e2e de Playwright, `tests/e2e/fabrica.spec.ts`, en escritorio, 390×844 y sin JavaScript.
  - Sin llamadas a modelos ni a la red.
- **Plataforma**: página estática por idioma, generada al compilar en Vercel.
- **Metas**: sin JavaScript propio de la página; el archivo de datos pesa menos de 150 KB; los presupuestos del
  principio V se mantienen.
- **Restricciones**:
  - en Vercel no hay historia completa de git ni carpeta privada: el build solo lee el archivo;
  - nada del proyecto de referencia (FR-4107);
  - el dominio nunca va escrito a mano.

## Verificación de la constitución

| Principio | Cómo se cumple |
|---|---|
| **I. Evolución** | Es una ruta nueva. El tablero de ingeniería solo suma un enlace de texto en su encabezado; el menú principal no cambia |
| II. Glass sobre movimiento | Usa `GlassSurface` y los tokens existentes, sin valores de glass sueltos. El diagrama no se anima |
| **III. Seguridad** | La página no recibe entradas ni tiene endpoints. El recolector solo lee archivos versionados, salta `privado/` y limpia correos, enlaces y rutas privadas de lo que guarda |
| IV. Contenido como datos | Los datos son un archivo tipado y versionado; los textos de la interfaz viven en `fabrica.json` con paridad ES y EN. Todo se renderiza en el servidor y se ve sin JavaScript |
| V. Rendimiento y accesibilidad | Sin JavaScript propio. El diagrama tiene nombre accesible y su lista de texto. El estado y la severidad llevan texto. Las tablas se desplazan dentro de su marco a 390 px |
| VI. Calidad | Pruebas del esquema, de las reglas de estado, de las olas, de Cotejo y del recolector, más lint, tipos, el e2e propio y las pruebas de los archivos compartidos que se tocan |
| **VII. Líneas exclusivas** | Solo toca sus rutas propias (tabla abajo). Lo compartido va en commits `base(052):` |
| **VIII. Simplicidad** | Sin dependencias, servicios ni variables nuevas. Un script local y un archivo versionado, como la 045. Cotejo no corre en el build |

## Rutas propias de la línea

| Ruta | Qué va |
|---|---|
| `app/[lang]/asi-se-construye/**` | `page.tsx` y `opengraph-image.tsx` |
| `components/fabrica/**` | `FabricaPage.tsx`, `FlowDiagram.tsx`, `MethodSection.tsx`, `WavesSection.tsx`, `TestsSection.tsx`, `InventorySection.tsx`, `CotejoSection.tsx`, `NextSection.tsx`, `format.ts` y `Fabrica.module.scss` |
| `content/fabrica/**` | `datos.json` (lo escribe el recolector) y `station.ts` |
| `lib/fabrica/**` | `paths.ts`, `data.ts` (esquema y carga), `state.ts`, `waves.ts`, `cotejo.ts`, `flow.ts` y `links.ts` |
| `scripts/fabrica-datos.mjs` | El recolector |
| `content/i18n/{es,en}/fabrica.json` | Los textos de la interfaz |
| `tests/unit/fabrica/**` y `tests/e2e/fabrica.spec.ts` | Las pruebas |

## Enmiendas a archivos compartidos

Van en commits `base(052):`, para que el integrador las revise aparte.

**En la Fase 0:**

1. **E-5201** El namespace `fabrica` en `lib/i18n/config.ts` y `lib/i18n/server.ts`, con su firma en
   `tests/contract/signatures.ts`. Los diccionarios `content/i18n/{es,en}/fabrica.json` son rutas propias y entran con
   una sola clave para que la base compile.
2. **E-5202** `/asi-se-construye` en `PUBLIC_PATHS` de `app/sitemap.ts`.
3. **E-5203** El script `fabrica:datos` (`node scripts/fabrica-datos.mjs`) en `package.json`. No entra en `test`,
   `prebuild`, `build` ni `verify`.
4. **E-5204** Un enlace de texto en el encabezado de `components/engineering/EngineeringDashboard.tsx`, con su clave
   `engineering.howBuilt` en `content/i18n/{es,en}/engineering.json`. Usa `FABRICA_PATH` de `lib/fabrica/paths.ts`, que
   entra en el mismo commit.

**Al integrar la línea (del integrador):**

1. `content/ailab/route/index.ts`: sumar `fabricaStation` de `content/fabrica/station.ts`.
2. `content/i18n/{es,en}/route.json`: las claves `route.evidence.fabrica-olas` y `route.evidence.fabrica-cotejo`, con
   los textos de `FABRICA_EVIDENCE_TEXT`.
3. Correr `npm run fabrica:datos` después de integrar las otras líneas de la ola, para que sus specs, su etiqueta y su
   merge entren a la página (P-5206).
4. Si se quiere, una línea en el `README.md` sobre `npm run fabrica:datos`. No hay variables nuevas.

## Contratos

**Consume:**

| Contrato | De | Uso |
|---|---|---|
| `classifyStatus`, `specTitle` y `plainMarkdown` | 045, `lib/engineering/specs.ts` | El estado escrito y el título de cada spec, con las mismas reglas del tablero |
| `repoFileUrl`, `commitUrl` y `ENGINEERING_PATH` | 045, `components/engineering/links.ts` | Enlaces a GitHub con la constante del repo (`LAB_REPO_URL`) y el enlace al tablero |
| `deployInfo` | 045, `lib/engineering/dashboard.ts` | El commit del despliegue para los enlaces a GitHub, o `main` fuera de Vercel |
| `COTEJO_REPO_URL` | 047, `components/ailab/cotejo/copy.ts` | El enlace al repo de Cotejo |
| `analyze`, `reportHash` y `CORE_VERSION` | `cotejo-core` (0.2.0 al empezar, 0.3.0 al cerrar) | Solo en el recolector; `--cotejo` carga otro núcleo para comparar versiones o para probar una falla |
| `PORTFOLIO_MCP_PATH` | 044, `lib/mcp/servers/portafolio` | La URL del MCP (Model Context Protocol) público, armada con `SITE_ORIGIN` |
| `RouteStation` | 042, `content/ailab/route/stations.ts` | La estación |
| `GlassSurface`, `SectionNav`, `BackgroundIntensity`, `pageMetadata` y la plantilla de imagen | Existentes | La página |

**Produce:**

- `FABRICA_PATH = '/asi-se-construye'`, en `lib/fabrica/paths.ts`.
- El archivo de datos, versión 1:
  ```
  {
    version: 1,
    takenAt, head,
    cotejo: { version },
    constitution: { version, principles: [{ number, title, blocking }] } | null,
    tests: { unit, contract, e2e, tiers: string[], verify, prebuild },
    specs: [{
      number, slug, main, heading, statusText, outcome, wave, lane,
      cotejo: { profile, units, counts: { error, warning, note }, families, hash } | { failed } | null
    }],
    events: [{ kind: 'base' | 'frozen' | 'merge', name, date, sha, lane?, spec?, title? }],
    approvals: [{ date, specs, decision, words }],
    examples: [{ spec, file, line, rule, family, severity, fragment, term, why: { es, en } }]
  }
  ```
- `fabricaStation` y `FABRICA_EVIDENCE_TEXT`, en `content/fabrica/station.ts`: prueba 4, `alsoProves: [3]`,
  2 minutos, `href: '/asi-se-construye'` y la spec `052`.

## Decisiones de diseño

| Decisión | Por qué | Qué se sacrifica |
|---|---|---|
| Un archivo versionado que escribe un script local | En Vercel no hay historia completa de git ni carpeta privada; así la página es estática y reproducible, como el historial de la 045 | Los datos envejecen hasta que el integrador corre el script; la página dice su fecha y su commit |
| El recolector guarda datos crudos y `lib/fabrica` calcula los estados | Las reglas se prueban con Vitest, y el tablero y esta página clasifican igual | El recolector repite la expresión que extrae la línea de estado |
| Cotejo corre en el recolector y no en el build | Costo cero en el build, mismo resultado en cada despliegue | Para ver un cambio de una spec hay que regenerar |
| Los enlaces van al commit del despliegue en Vercel y a `main` en local | La línea de cada hallazgo coincide con el archivo de ese commit | En local, un enlace puede apuntar a una línea movida |
| Un solo SVG en serpentina, tres por tres | Se lee igual en el celular y en el escritorio, sin dos diagramas | Las etiquetas largas van en dos renglones |
| Los textos del repo van en español también en la página en inglés, marcados con `lang="es"` | Son citas del repo y de las palabras del autor; traducirlos sería inventarlos | Un lector en inglés ve títulos en español |
| Una spec en la que Cotejo falla no cuenta en los totales | Contarla como cero hallazgos sería mentir | Los totales cubren una spec menos, y la página lo dice |

## Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Los datos quedan viejos después de integrar otras líneas | Medio | El integrador corre `npm run fabrica:datos` por ola (P-5206); la página dice la fecha y el commit de los datos |
| Cotejo se cae con una spec | Medio | El recolector atrapa el error por spec, guarda el motivo y sigue (P-5204) |
| Un fragmento trae un nombre que no debe ser público | Alto | Los ejemplos salen de la línea 041 en adelante, el recolector limpia correos, enlaces y rutas privadas, y la revisión de nombres prohibidos corre sobre el diff |
| La página se vuelve una pared de tablas | Medio | Secciones con navegación, grupos plegables cerrados por defecto y totales primero |
| Choques en los archivos compartidos con la 053 y la 055 | Bajo | Commits `base(052):` pequeños y separados; el integrador resuelve el orden de las listas |

## Validación

- `npx vitest run tests/unit/fabrica`.
- Las pruebas de lo compartido que se toca: `tests/unit/p7`, `tests/unit/seo`, `tests/unit/engineering`,
  `tests/unit/route` y `tests/contract`.
- `npm run lint` y `npm run typecheck`.
- `npx playwright test tests/e2e/fabrica.spec.ts` en `desktop-chromium`, `mobile-chromium` y `no-js`, contra
  `next dev --webpack` en el puerto 3152.
- La revisión de nombres prohibidos contra `041-base-ola4`. Nunca la suite exhaustiva.

## Seguimiento de complejidad

Sin violaciones de la constitución.
