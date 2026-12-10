# 052 — Así se construye

Pedido del autor, 29 de noviembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 4, línea L11). Para el
entrevistador que quiere saber cómo trabaja Camilo con IA y con método, y para el líder técnico que pregunta cómo se
controla la calidad cuando hasta tres agentes construyen en paralelo. Depende de la
[045](../045-tablero-de-ingenieria/spec.md) (el tablero y su historial versionado) y de la
[047](../047-cotejo-revisor-de-specs/spec.md) (el núcleo de Cotejo).

Estado final: aprobada por el autor el 10 de diciembre de 2026, con sus preguntas abiertas en su valor por defecto.

Estado: provisional, 29 de noviembre de 2026. Arranca con sus preguntas abiertas en su valor por defecto y el autor la
revisa después ([aprobacion.md](../041-pruebame-en-vivo/aprobacion.md), ola 4).

## Qué hace

Una página pública, «Así se construye», explica en cinco minutos cómo se construye este sitio:
- el flujo, del pedido a `main`, en un diagrama;
- el método: spec, plan y tareas con Spec Kit, una constitución con principios que bloquean y la aprobación del autor
  spec por spec, con sus palabras;
- las olas: líneas en paralelo con rutas exclusivas, contratos congelados con etiquetas de git, una sesión que integra
  y un push por ola;
- las pruebas por niveles y la verificación antes de cada push;
- Cotejo, el revisor de specs del autor, corriendo sobre las specs del propio sitio.

Todo sale de datos reales del repo: las carpetas de `specs/`, las etiquetas y los merges de git, el registro de
aprobaciones y el reporte de Cotejo. Un recolector local los junta en un archivo versionado, y la página solo lo lee.

## Qué prueba en la entrevista

- **Prueba 4, entrega con IA (principal):** el método completo a la vista, con fechas, etiquetas y commits que
  se pueden abrir.
- **Prueba 3, código real:** cada spec enlaza a su archivo en GitHub, y cada hallazgo de Cotejo, a su línea.
- **Públicos:** el senior full-stack con IA (cómo se mete calidad en una entrega con agentes) y el AI Engineer remoto
  (agentes en paralelo con contratos y revisión determinista antes de gastar modelos).

## Historias de usuario

### H1 — Entender el flujo en un minuto (P1)

El entrevistador abre la página y ve un diagrama: pedido, spec, aprobación, base congelada, líneas, integración,
verificación, `dev` y `main` con la confirmación del autor. Debajo, cada paso en una frase.

**Por qué esta prioridad:** es la idea completa en una sola vista. Sin esto, el resto son tablas sueltas.

**Prueba independiente:** la página renderizada en el servidor trae el diagrama con su nombre accesible y la lista de
los nueve pasos, en español y en inglés.

**Escenarios:**

1. **Dado** la página en español, **cuando** carga, **entonces** el diagrama muestra los nueve pasos en orden y su
   nombre accesible dice qué representa.
2. **Dado** un lector de pantalla, **cuando** llega al diagrama, **entonces** escucha su título y encuentra la misma
   secuencia como lista de texto.
3. **Dado** la página en inglés, **cuando** carga, **entonces** el diagrama y la lista están en inglés.

### H2 — Ver todas las specs con su estado (P1)

El entrevistador recorre el inventario: número, título, estado, ola y línea de cada spec, con su enlace al archivo en
GitHub.

**Por qué esta prioridad:** muestra que el método no es un discurso: hay más de cincuenta specs con su estado escrito.

**Prueba independiente:** con el archivo de datos versionado, la tabla trae una fila por cada carpeta numerada de
`specs/` al commit de los datos.

**Escenarios:**

1. **Dado** el archivo de datos, **cuando** se abre el inventario, **entonces** cada spec trae su número, su título, su
   estado y, si pertenece a una ola, su ola y su línea.
2. **Dado** una spec con la sección «Cómo quedó», **cuando** se calcula su estado, **entonces** queda «construida»,
   salvo que su línea de estado diga «provisional» o «en curso».
3. **Dado** una carpeta sin `spec.md` (una propuesta o unas notas), **cuando** aparece en la tabla, **entonces** su
   estado dice «notas» y el enlace va a su archivo principal.

### H3 — Ver las olas en el tiempo (P2)

Una línea de tiempo muestra cada ola: su base congelada, las etiquetas de los contratos que se congelaron y la
integración de cada línea, con su fecha y su hora.

**Por qué esta prioridad:** prueba el paralelismo con datos de git. La página se sostiene sin ella, pero prueba menos.

**Prueba independiente:** sobre un repo de prueba con etiquetas y merges, el recolector arma las olas en orden y asigna
cada evento a la ola correcta.

**Escenarios:**

1. **Dado** las etiquetas `041-base-ola1` a `041-base-ola4`, **cuando** se arma la línea de tiempo, **entonces** hay una
   ola por etiqueta, en orden de fecha.
2. **Dado** un merge `merge(041): integra la L7 (048, base de conocimiento honesta)`, **cuando** se lee, **entonces**
   aparece en su ola con la línea L7, la spec 048 y su fecha.
3. **Dado** una ola sin integraciones todavía, **cuando** se muestra, **entonces** dice «en curso» y no inventa una
   duración.

### H4 — Cotejo sobre las propias specs (P2)

Una sección muestra lo que Cotejo, el revisor de specs del autor, encuentra en las specs del sitio: cuántos hallazgos
tiene cada una por severidad y por familia, los totales, hasta 6 ejemplos con su enlace a la línea en GitHub y las
specs que no pudo leer.

**Por qué esta prioridad:** es honesto y poco común: el autor muestra los defectos de su propio método. Depende de la
047.

**Prueba independiente:** sobre un repo de prueba, los conteos que guarda el recolector coinciden con correr
`cotejo-core` sobre el mismo archivo.

**Escenarios:**

1. **Dado** una spec con hallazgos, **cuando** se abre su fila, **entonces** se ven sus errores, avisos y notas, y sus
   familias con su número.
2. **Dado** un ejemplo, **cuando** se abre su enlace, **entonces** lleva al archivo y a la línea en GitHub, y el texto
   explica por qué Cotejo lo señala.
3. **Dado** una spec en la que Cotejo falla, **cuando** aparece, **entonces** dice que no se pudo revisar y por
   qué, y no cuenta cero hallazgos.

### H5 — Seguir explorando (P3)

Al final, la página enlaza al tablero de ingeniería, a la ruta de 10 minutos, al repo de Cotejo y al MCP (Model Context
Protocol) público. La ruta suma una estación que lleva a esta página.

**Por qué esta prioridad:** conecta la página con lo que ya existe. Sin ella, la página funciona igual.

**Prueba independiente:** los cuatro enlaces existen, y la estación cumple el contrato `RouteStation` de la 042.

**Escenarios:**

1. **Dado** la sección final, **cuando** el entrevistador la lee, **entonces** encuentra los cuatro enlaces con su
   descripción.
2. **Dado** el tablero de ingeniería, **cuando** lo abre, **entonces** encuentra un enlace de texto discreto hacia esta
   página, sin cambios en el diseño aprobado del tablero.

## Casos límite

- El archivo de datos no existe o no cumple su esquema: la página lo dice en cada sección y no muestra números.
- Cotejo falla con una spec: la fila dice «no se pudo revisar» con el motivo, y los totales no la cuentan.
- Una carpeta numerada no tiene `spec.md`: entra al inventario como «notas», sin línea de estado ni hallazgos.
- Una spec no dice a qué ola pertenece: la columna de ola queda vacía con su texto para lector de pantalla.
- Una etiqueta de contrato es anterior a la primera base de ola: queda fuera de la línea de tiempo, y la página dice
  cuántas quedaron fuera.
- Un título, un asunto o un fragmento trae un correo, un enlace o una ruta privada: el recolector lo limpia antes de
  guardarlo.
- En la página en inglés, los títulos de las specs, los fragmentos y las palabras del autor van en español, como están
  en el repo, marcados con su idioma.

## Requisitos

- **FR-5201** La página «Así se construye» existe en español y en inglés con el mismo slug, se renderiza en el servidor,
  no tiene estado y se ve entera sin JavaScript.
- **FR-5202** Un diagrama propio del flujo muestra nueve pasos en orden: pedido, spec, aprobación, base congelada,
  líneas, integración, verificación, `dev` y `main` con la confirmación del autor. Tiene nombre accesible y textos en
  los dos idiomas.
- **FR-5203** Una lista de texto repite los nueve pasos del diagrama, con una frase por paso.
- **FR-5204** La sección del método nombra los tres artefactos de Spec Kit (spec, plan y tareas) y muestra la versión de
  la constitución con sus principios, marcando los que bloquean una entrega.
- **FR-5205** La sección del método muestra el registro de decisiones del autor: fecha, specs, decisión y sus palabras
  tal como están en el registro.
- **FR-5206** La sección de las olas explica las rutas exclusivas por línea, los contratos congelados con etiquetas, la
  sesión que integra y el push por ola.
- **FR-5207** La sección de pruebas muestra los tres niveles de la suite e2e, el comando de verificación antes de cada
  push y el número de archivos de prueba unitarios, de contrato y e2e, todo leído del repo.
- **FR-5208** El inventario trae una fila por cada carpeta numerada de `specs/`, con número, título, estado, ola,
  línea y enlace al archivo principal en GitHub.
- **FR-5209** El estado de cada spec sale de reglas fijas y explicadas en la página:
  - sin `spec.md`, «notas»;
  - con «provisional» en su línea de estado, «provisional»;
  - con «en curso» o «en construcción», «en construcción»;
  - con la sección «Cómo quedó», «construida»;
  - si no, lo que diga su línea de estado: construida, aprobada o borrador;
  - sin línea de estado, «sin estado escrito».
- **FR-5210** La línea de tiempo arma una ola por cada etiqueta `041-base-olaN`. Le asigna, por fecha, cada etiqueta de
  contrato congelado (`*-congelad*` y `*-base`) y cada merge `merge(041): integra la L*`, con su fecha, su commit, su
  línea y su spec.
- **FR-5211** Cada ola muestra el tiempo entre su base y su última integración. Si no tiene integraciones, dice «en
  curso».
- **FR-5212** La sección de Cotejo muestra, por spec, los hallazgos de `cotejo-core`, con su versión, por severidad
  (error, aviso y nota) y por familia, más los totales de todas las specs revisadas.
- **FR-5213** La sección de Cotejo muestra hasta 6 ejemplos de familias distintas, con su spec, su severidad, el
  fragmento, el porqué en el idioma de la página y el enlace a su línea en GitHub.
- **FR-5214** La sección de Cotejo dice cuántas specs no pudo revisar y por qué, y declara su encuadre: «lo que mi
  revisor encuentra en mis propias specs», sin corregirlas en la página.
- **FR-5215** Los datos salen de un recolector local que corre a mano y guarda un archivo versionado con su fecha y su
  commit. El build no lee la historia de git ni carpetas privadas.
- **FR-5216** El recolector solo lee archivos versionados. Excluye las carpetas `privado/` y limpia correos, enlaces y
  rutas privadas de todo texto que guarda.
- **FR-5217** Los enlaces a GitHub usan la constante del repo que ya existe y, en Vercel, el commit del despliegue. Las
  URL absolutas del sitio usan `SITE_ORIGIN`.
- **FR-5218** La página enlaza al tablero de ingeniería, a la ruta de 10 minutos, al repo de Cotejo y al MCP público.
- **FR-5219** Una estación de la ruta de 10 minutos lleva a la página, con sus textos de evidencia en los dos idiomas.
- **FR-5220** El tablero de ingeniería suma un enlace de texto discreto a la página. El menú principal no cambia.
- **FR-5221** Funciona con teclado y lector de pantalla. El estado y la severidad van con texto, no solo con color. A
  390 px de ancho, la página no se desplaza a lo ancho: las tablas se desplazan dentro de su marco.
- **FR-5222** La página entra al sitemap y trae su imagen para compartir.

## Entidades clave

- **Spec del inventario:** número, slug, archivo principal, título, línea de estado, si tiene «Cómo quedó», ola, línea y
  su reporte de Cotejo (o su falla).
- **Evento de ola:** tipo (base, congelada o integración), nombre, fecha, commit y, si es integración, línea y spec.
- **Decisión del autor:** fecha, specs, decisión y palabras.
- **Ejemplo de Cotejo:** spec, archivo, línea, regla, familia, severidad, fragmento y porqué en los dos idiomas.

## Criterios de éxito

- **SC-5201** El 100 % de las carpetas numeradas de `specs/` al commit de los datos aparece en el inventario.
- **SC-5202** El 100 % de las etiquetas `041-base-olaN`, `*-congelad*` y `*-base` y de los merges
  `merge(041): integra la L*` alcanzables desde ese commit, y posteriores a la primera base, aparece en la línea de
  tiempo con su fecha.
- **SC-5203** En un repo de prueba, los conteos por severidad y por familia que guarda el recolector son iguales a los
  de correr `cotejo-core` sobre el mismo archivo.
- **SC-5204** Sin JavaScript, la página muestra el diagrama, la lista de pasos, el inventario, las olas y Cotejo.
- **SC-5205** Cero violaciones críticas o serias de axe, y a 390×844 la página no se desplaza a lo ancho.
- **SC-5206** El autor, o una persona que no conoce el sitio, explica el flujo después de leer la página durante 5
  minutos o menos.

## Incluye

- La página en los dos idiomas, con su imagen para compartir y su entrada en el sitemap.
- El diagrama, la lista de pasos y las secciones del método, las olas, las pruebas y Cotejo.
- El recolector local, su archivo de datos y el script `fabrica:datos`.
- La estación de la ruta en su carpeta, con sus textos de evidencia.
- El enlace de texto desde el tablero de ingeniería.

## No incluye

- Correr Cotejo en el build o en el navegador: eso ya lo hace la tarjeta A11 del AI Lab.
- Las capas semánticas y de trazabilidad de Cotejo (C2, C3 y C4): solo la capa determinista.
- Corregir las specs que Cotejo señala: la página muestra los hallazgos tal como salen.
- Los pushes a `dev`: git no guarda cuándo se empujó cada ola, así que la página lo explica y no lo grafica.
- Las métricas de pruebas, despliegues y gasto: ya están en el tablero de ingeniería, y la página enlaza a él.
- Un ítem en el menú principal.
- Traducir al inglés los títulos de las specs, los fragmentos o las palabras del autor.
- Nada del proyecto de referencia: ni su nombre, ni su vocabulario, ni sus diagramas.

## Supuestos

- El repo del sitio sigue siendo público, así que enlazar a sus archivos no expone nada nuevo.
- `cotejo-core` está instalado (0.2.0 al escribir esta spec) y corre en Node 22 sin red.
- El integrador regenera los datos al integrar cada ola, como el historial de la 045.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-5201 | ¿Ruta y título de la página? | `/{lang}/asi-se-construye` en los dos idiomas, como `/ingenieria`, con el título «Así se construye» y «How it is built» |
| P-5202 | ¿Por dónde se entra? | Un enlace de texto desde el tablero de ingeniería y la estación de la ruta. Sin ítem en el menú principal |
| P-5203 | ¿Se muestran las palabras del autor del registro de decisiones? | Sí, tal como están, con su fecha y en español también en la página en inglés |
| P-5204 | ¿Qué pasa con una spec en la que Cotejo falla? | La página lo dice con el motivo y no cuenta la spec en los totales. El arreglo queda para la versión siguiente de Cotejo |
| P-5205 | ¿Cuántos ejemplos de Cotejo y de qué specs? | Hasta 6, uno por familia, de las specs de la línea 041 en adelante, primero los más severos |
| P-5206 | ¿Cada cuánto se regeneran los datos? | Al integrar cada ola, con el recolector de datos, en la sesión que integra |
| P-5207 | ¿Se muestra el estado escrito de las primeras specs aunque diga «Draft»? | Sí, tal como está, con una nota que explica por qué |
| P-5208 | ¿A qué prueba de la ruta suma la estación? | Prueba 4 (entrega con IA) y también la 3 (código real), con 2 minutos |

## Cómo quedó (2 de diciembre de 2026)

Construida por la línea L11 en la rama `lane/052-fabrica`, desde la etiqueta `041-base-ola4`, con las preguntas abiertas
en su valor por defecto. La Fase 0 va en un commit `base(052):` aparte (T5201 a T5204). Faltan la estación en el
registro de la ruta con sus textos de evidencia, regenerar los datos al integrar la ola y la etiqueta `052-base`
(T5205), que son del integrador, y lo del autor (abajo).

**Los datos.** El recolector lee lo que está en el commit actual con `git show` y `git ls-tree`, nunca el
árbol de trabajo ni las carpetas `privado/`, y avisa si hay cambios sin commit en `specs/`. Al cierre trae:
- 52 carpetas numeradas;
- 21 eventos de olas: cinco bases (la `041-base-ola2b` cuenta en la ola 2), siete contratos congelados y nueve
  integraciones;
- las 13 decisiones del registro, con las palabras del autor;
- los ocho principios de la constitución 3.0.0, cuatro de ellos bloqueantes;
- los archivos de prueba por nivel y los comandos de `verify` y `prebuild`;
- Cotejo sobre 49 archivos `spec.md`.

La etiqueta `041-base-pulido` no entra: no cumple los patrones del pedido. La página no lee git: en Vercel solo importa
`content/fabrica/datos.json`, y si no cumple su esquema lo dice en cada sección.

**El estado de las specs.** Con las reglas de FR-5209 quedan 32 construidas, cuatro en construcción (013, 017, 041 y
051), nueve en borrador (001 a 007, 009 y 010), tres notas (012, 014 y 015), tres sin estado escrito (011, 016 y 018)
y esta, provisional. La línea de estado se clasifica con `classifyStatus` del tablero de la 045.

**Cotejo sobre las specs del sitio.** La línea arrancó con `cotejo-core` 0.2.0 y cerró con la 0.3.0, que llegó al
`node_modules` compartido durante la ola. La página dice la versión que corrió, y las pruebas la leen de `CORE_VERSION`.
- **Con la 0.2.0:** revisaba 48 specs, con 554 hallazgos, y se caía con la 051. Una línea de continuación que es solo
  «28.» se leía como un ítem de lista ordenada sin contenido, y `flushItem` leía `.line` de `undefined`. La página
  mostraba la 051 aparte, con el error tal como salía, y fuera de los totales.
- **Con la 0.3.0:** revisa las 49 y encuentra 622 hallazgos: 44 errores, 254 avisos y 324 notas.
  - Por familia: IDs 248 (38 errores, todos de un ID definido dos veces), glosario 198 (acrónimos sin definir),
    estructura 115, lenguaje 52, referencias 6 (errores), números 2 y duplicados 1.
  - Las tres reglas nuevas de estructura suman 78: 34 criterios compuestos, 24 specs sin la sección «No incluye» y 20
    detalles de implementación escritos en la spec.
- **Queda para Cotejo:** su mensaje de acrónimos sigue diciendo «se usa 1 veces».

Como la 0.3.0 ya no se cae, la prueba del recolector simula la falla con un núcleo falso (`--cotejo`), para que el
camino de «no se pudo revisar» siga probado. Esta spec sale sin hallazgos con las dos versiones: Cotejo corrió sobre
ella antes de cada commit, y se ajustaron «entrega rápida», «varios», «pocos», «MCP» sin definir y un comando de
terminal que iba en la spec y no en el plan.

**Decisiones propias que el plan no fijaba.**
- Los ejemplos citan la línea fuente y no el texto de la unidad, con «…» cuando la línea sigue o continúa, y marcan el
  término señalado. Salen de cuatro familias, porque las specs de la 041 en adelante solo tienen esas.
- El registro de decisiones va como lista, con cinco a la vista y el resto plegado: en el celular, una tabla de cuatro
  columnas medía casi seis pantallas.
- Las olas son plegables, con las dos más nuevas abiertas. El inventario usa el título como enlace, sin columna de
  archivo. A 390 px, la tabla de Cotejo spec por spec muestra solo el número, y el título queda para el lector de
  pantalla.
- Las tablas que se pueden desplazar son regiones con nombre y foco, por la regla `scrollable-region-focusable` de axe.
- La URL del MCP se arma con `SITE_ORIGIN` y `PORTFOLIO_MCP_PATH`. Los enlaces a GitHub usan `repoFileUrl` con el commit
  de `deployInfo`, o `main` fuera de Vercel.
- La página no agrega tarjetas al AI Lab, así que la instrucción de Mini Cherced no crece.

**Revisión a mano.** En `next dev --webpack` en el puerto 3152, sin llaves y con la base en memoria. Capturas de
390×844 en Chromium y WebKit, en español y en inglés, en tema claro y oscuro, y de 1280 en escritorio:
- la página no se desplaza a lo ancho;
- no sale ningún pedido fuera del sitio;
- el enlace del tablero de ingeniería queda debajo de la zona horaria, sin cambiar el resto del encabezado.

El e2e `tests/e2e/fabrica.spec.ts` pasa en `desktop-chromium`, `mobile-chromium` y `no-js`.

**Pendiente del autor.**
- Revisar la spec provisional y sus valores por defecto (P-5201 a P-5208), en especial publicar sus palabras del
  registro (P-5203).
- Medir SC-5206 con una persona que no conoce el sitio.
