# Plan de implementación: 060 — Formularios que aguantan el celular

**Línea**: 060 | **Fecha**: 10 de diciembre de 2026 | **Spec**: [spec.md](./spec.md) | **Base**:
[006](../006-mobile/) (los patrones móviles y las áreas táctiles) y [059](../059-ai-lab-rapido/plan.md) (las capturas
de antes y después) | **Estado**: provisional

## Resumen

Primero se audita, después se arregla y al final se prueba:
1. **Auditoría.** Tres scripts de Playwright fuera del repo miden en el DOM cada estado de cada pantalla con formularios,
   en Chromium y WebKit y en seis tamaños, y guardan capturas. Un cuarto script resume los defectos por pantalla.
2. **Arreglos.** Cada defecto se arregla en el componente donde nace:
   - la fuente de los campos sube a 16 px en pantalla táctil o angosta, en el `*.module.scss` de cada campo;
   - el texto de un botón que no cabe se parte en líneas, en la fila de botones de cada demo. El botón compartido no
     cambia, porque también vive en filas que se desplazan de lado y ahí debe seguir en una línea;
   - los elementos que se salen se contienen con `min-width: 0`, `max-width: 100%` u `overflow-wrap`;
   - los atributos de teclado van en el TSX de cada campo.
3. **Pruebas.** Un e2e móvil, `tests/e2e/responsive-formularios.spec.ts`, en `mobile-chromium` y en un proyecto nuevo,
   `mobile-webkit`, que solo corre ese archivo.

## Contexto técnico

- **Lenguaje:** TypeScript estricto, SCSS con CSS Modules en modo «pure».
- **Dependencias:** ninguna nueva. Playwright y WebKit ya están instalados.
- **La consulta táctil:** `(pointer: coarse), (max-width: 767.98px)`, la que ya usan el botón pequeño, el blog y el
  portafolio. Si más de un componente la necesita, pasa a un mixin en `styles/_breakpoints.scss` (`bp.touch`), con la
  misma consulta.
- **Estilos:** cada selector nuevo lleva una clase local; donde el campo es un elemento sin clase dentro de una clase
  local (`.field input`), la regla va anidada en esa clase.
- **Compilación:** después de cambiar estilos, `/es` y cada página tocada se piden a `next dev --webpack` en el puerto
  3201 y deben responder 200 sin errores en el registro.
- **Pruebas:**
  - el e2e nuevo, en `mobile-chromium` (390×844) y `mobile-webkit` (390×844, perfil del iPhone 13), contra el servidor
    de desarrollo con `E2E_PORT=3201 E2E_REUSE_SERVER=1`;
  - una prueba unitaria que compila los SCSS tocados y comprueba cada regla dentro de la consulta táctil;
  - las pruebas unitarias de los componentes que se toquen, si las tienen;
  - capturas de escritorio de antes y después, con un script fuera del repo, comparadas píxel a píxel.
- **Sin llamadas reales:** las demos corren en simulador, sin llaves; la red fuera de `localhost` se corta en los
  scripts, y el e2e no envía nada que llame a un proveedor.

## Verificación de la constitución

| Principio | Cómo se cumple |
|---|---|
| **I. Evolución, no reemplazo** | Ningún formulario cambia de diseño, de orden ni de texto. Solo se arregla lo que se desmaqueta en el celular, y el escritorio queda igual |
| II. Glass sobre movimiento | Los campos conservan su glass; solo cambia su tamaño de letra en pantalla táctil |
| III. Seguridad real | Sin cambios de datos ni de rutas. `autocomplete` solo se agrega en campos que piden datos del propio visitante |
| IV. Contenido como datos | Ningún texto cambia de lugar ni se escribe dos veces |
| **V. Rendimiento y accesibilidad** | Áreas táctiles de 44 px, teclados correctos y sin zoom forzado. Sin JavaScript nuevo |
| **VI. Calidad verificable** | Auditoría con método, capturas de antes y después, e2e móvil en dos motores y comparación de escritorio |
| VII. Propiedad exclusiva | No toca `lib/ai/**`, `content/ailab/**`, `lib/ailab/**`, `specs/041-*`, `specs/00[1-6]-*` ni la constitución |
| **VIII. Simplicidad operativa** | Sin dependencias, variables ni servicios nuevos |

No hay violaciones que justificar.

## Estructura

```text
specs/060-responsive-de-formularios/
├── spec.md
├── plan.md
├── tasks.md
├── lista-celular.md
└── capturas/              # antes y después de cada defecto, recortadas
styles/_breakpoints.scss   # mixin touch, si hace falta
components/**/*.module.scss y *.tsx   # los arreglos, en el componente que falla
tests/e2e/responsive-formularios.spec.ts
tests/unit/responsive/formularios.test.ts
playwright.config.ts       # proyecto mobile-webkit, solo para el archivo nuevo
```

## Riesgos

- **Una regla compartida que cambia el escritorio.** Todo arreglo de tamaño va dentro de la consulta táctil, y las
  capturas de escritorio lo comprueban.
- **El botón que parte su texto cambia el alto de una fila.** Solo pasa cuando el texto no cabe, que es justo cuando hoy
  se sale.
- **Un campo de 16 px que empuja su fila.** Se revisa con las capturas de los seis tamaños; si una fila no cabe, el
  campo toma el ancho de su fila.
- **WebKit de Playwright no es un iPhone.** No hace zoom ni saca teclado; la lista del autor lo cubre.
