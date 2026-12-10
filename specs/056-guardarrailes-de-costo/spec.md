# 056 — Guardarraíles de costo de LLM

Pedido del autor, 2 de diciembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 5, línea L15). Para el
equipo que pone llamadas a modelos en su producto y para quien revisa sus PR. Depende de la
[043](../043-tres-proveedores-y-arena/spec.md) (precios, techo y meta del mes) y de la
[045](../045-tablero-de-ingenieria/spec.md) (resultados de evals y consumos típicos).

Estado final: aprobada por el autor el 10 de diciembre de 2026, con sus preguntas abiertas en su valor por defecto.

Estado: provisional, 2 de diciembre de 2026. Se construye con las preguntas abiertas en su valor por defecto, y el
autor la confirma, la cambia o la tumba al revisarla ([aprobacion.md](../041-pruebame-en-vivo/aprobacion.md), ola 5).

## Qué hace

`costo-llm` es una GitHub Action propia, con su CLI y su núcleo puro. En cada PR responde una pregunta: **¿este
cambio hace que las llamadas a modelos de lenguaje (LLM) del repo cuesten más de lo que el equipo aceptó?**

- **El presupuesto es un archivo de datos** del repo analizado: los topes por corrida, por día o por mes, por
  funcionalidad, por línea o por proveedor, y la tabla de precios por millón de tokens con su fuente y su fecha.
- **La entrada es lo que el repo ya tiene:**
  - los resultados de sus evals, con su costo;
  - sus consumos típicos declarados;
  - los prompts que cambian en el PR, con un estimado de tokens.
- **La salida:**
  - el costo antes y después del PR, el delta y qué tope se pasa;
  - anotaciones en el PR y un resumen en Markdown;
  - un JSON versionado con su hash;
  - un código de salida según el modo: informar o fallar.

No llama a ningún modelo, no usa la red y no ejecuta código del repo: lo lee como datos.

En el sitio entran la spec, un presupuesto de ejemplo para el propio sitio y el reporte que da la CLI sobre él. El
workflow del sitio llega cuando exista el repo público y su release (P-5601 y P-5602).

## Qué prueba en la entrevista

- **Prueba 3, código de calidad:** un núcleo puro y determinista, con dinero en enteros, un lector estático de
  TypeScript que no ejecuta nada y un reporte reproducible con hash.
- **Prueba 4, entrega rápida con IA:** el costo de un prompt se revisa en el PR, como el rendimiento o la cobertura,
  antes de que llegue la factura.
- **Públicos:**
  - el AI Engineer, que tiene que explicar cuánto cuesta su producto por uso y por mes;
  - el senior full-stack, que pone guardas en CI;
  - el líder técnico, que fija un presupuesto y quiere verlo cumplido sin leer cada prompt.

## Caso de negocio

- **Problema:** el costo de un producto con LLM cambia en PR que nadie lee como cambios de costo:
  - un prompt de sistema que crece y viaja en cada llamada;
  - un modelo más caro en una sola línea de configuración;
  - un paso más en el bucle de un agente;
  - una funcionalidad nueva con su volumen.

  Se descubre en la factura, un mes después.
- **Para quién:** equipos de 2 a 20 personas con LLM en producción, que ya miden algo (evals o consumos estimados)
  pero no lo comparan contra un presupuesto en cada cambio.
- **Qué evita:** subir el gasto del mes sin que nadie lo decida, y cambiar el presupuesto sin que se vea en la
  revisión.
- **Cómo se mide:**
  - con el reporte sobre el propio sitio, que reproduce al micro-USD el costo que el sitio calcula para cada
    consumo típico;
  - con las pruebas del repo nuevo, que cubren cada estado de un tope.

## Historias de usuario

### H1 — Ver en el PR cuánto cuesta el cambio (P1)

Una desarrolladora abre un PR que sube los tokens de salida de una funcionalidad. El resumen del job le muestra el
costo por corrida y por mes antes y después, el delta, y cómo queda cada tope. La funcionalidad aparece anotada en
la línea del archivo donde se declara su consumo.

**Por qué esta prioridad:** es la pregunta del producto. Sin esto no hay nada que bloquear.

**Prueba independiente:** una base y una cabeza de prueba, con un consumo que cambia, dan un reporte con el antes, el
después y el delta de esa funcionalidad.

**Escenarios:**

1. **Dado** un consumo declarado que pasa de 1.000 a 3.000 tokens de salida, **cuando** corre el análisis,
   **entonces** el reporte da el costo por corrida antes y después, calculado con la tabla de precios.
2. **Dado** una funcionalidad con volumen por día, **cuando** corre el análisis, **entonces** el reporte da su costo
   por día y por mes, con un mes de 30 días.
3. **Dado** una funcionalidad sin volumen, **cuando** corre el análisis, **entonces** sale como no cuantificada y no
   entra en los totales del día ni del mes.
4. **Dado** un PR que no toca nada de lo que lee el presupuesto, **cuando** corre el análisis, **entonces** el delta
   de cada funcionalidad es cero.
5. **Dado** un consumo que cambia, **cuando** la Action escribe sus anotaciones, **entonces** sale una nota en el
   archivo y la línea de ese consumo.

### H2 — Bloquear lo que pasa un techo (P1)

El líder técnico fija un techo mensual y pone la Action en modo fallar. Un PR que hace pasar el techo sale en rojo,
con el tope, el monto y la funcionalidad que más sube. Un PR que no toca el costo pasa, aunque el techo ya estuviera
pasado antes.

**Por qué esta prioridad:** una guarda que solo informa se ignora. Pero una que bloquea todo PR cuando el techo ya
estaba pasado se apaga.

**Prueba independiente:** con los cuatro estados de un tope (dentro, lo pasa el PR, ya pasado y empeora, ya pasado
sin empeorar), el código de salida de cada modo es el esperado.

**Escenarios:**

1. **Dado** un techo mensual de 10 USD y un PR que lleva el mes de 8 a 12 USD, **cuando** corre en modo fallar,
   **entonces** sale con código 1.
2. **Dado** el mismo PR, **cuando** corre en modo informar, **entonces** sale con código 0.
3. **Dado** un techo que ya estaba pasado en la base, **cuando** el PR no sube el costo que cubre, **entonces** sale
   una advertencia.
4. **Dado** un techo que ya estaba pasado en la base, **cuando** el PR sube el costo que cubre, **entonces** sale un
   error.
5. **Dado** una meta que el PR pasa, **cuando** corre en modo fallar, **entonces** sale una advertencia y no un error.
6. **Dado** un tope por corrida filtrado por proveedor, **cuando** una funcionalidad llama a dos proveedores,
   **entonces** el tope solo mide lo que cuesta el proveedor del filtro.
7. **Dado** un consumo nuevo con un modelo que no está en la tabla de precios, **cuando** corre en modo fallar,
   **entonces** sale con código 1.

### H3 — Estimar el prompt que cambia (P1)

Un desarrollador alarga el prompt de sistema de un asistente que hace hasta cuatro llamadas por pregunta. No tocó el
consumo declarado. El reporte estima los tokens que suma el prompt, los multiplica por las llamadas y muestra lo que
eso cuesta por corrida y por mes.

**Por qué esta prioridad:** es el cambio de costo más común y el que menos se ve: el prompt viaja en cada llamada.

**Prueba independiente:** un prompt de prueba que crece da un delta de tokens igual al del contador sobre los dos
textos, y un costo igual a ese delta por las llamadas y por el precio de entrada.

**Escenarios:**

1. **Dado** un prompt guardado como constante en un archivo TypeScript, **cuando** cambia en el PR, **entonces** el
   reporte da sus tokens antes y después, con el nombre del contador.
2. **Dado** un prompt que suma tokens y viaja en 4 llamadas por corrida, **cuando** corre el análisis, **entonces**
   el costo después suma esos tokens por 4 al precio de entrada del modelo de la funcionalidad.
3. **Dado** un PR que cambia el prompt y también el consumo declarado de la funcionalidad, **cuando** corre el
   análisis, **entonces** manda el consumo declarado y el estimado no se suma.
4. **Dado** un prompt que se construye con código que el lector no entiende, **cuando** corre el análisis,
   **entonces** sale un aviso con su archivo y su línea.

### H4 — El presupuesto como datos que se revisan (P2)

El presupuesto vive en el repo y cambia en PR, como el código. Si un PR sube un tope o baja un precio, el reporte lo
dice. Si un precio está vencido o se revisó hace mucho, también.

**Por qué esta prioridad:** una guarda que se apaga subiendo el tope en el mismo PR no protege nada si nadie lo ve.

**Prueba independiente:** un presupuesto de prueba con cada clase de error da un mensaje con su archivo y su línea, y
un PR que sube un tope da una advertencia que nombra el tope.

**Escenarios:**

1. **Dado** un presupuesto con una clave mal escrita, **cuando** corre el análisis, **entonces** para con un mensaje
   que nombra el archivo y la línea.
2. **Dado** un tope que nombra una funcionalidad que no existe, **cuando** corre el análisis, **entonces** para con un
   mensaje que nombra el tope.
3. **Dado** un PR que sube el techo mensual, **cuando** corre el análisis, **entonces** sale una advertencia con el
   monto antes y después.
4. **Dado** un precio con vigencia hasta una fecha anterior a la de referencia, **cuando** corre el análisis,
   **entonces** sale una advertencia de precio vencido.
5. **Dado** un análisis sin fecha de referencia, **cuando** termina, **entonces** el reporte dice que no revisó la
   vigencia de los precios.
6. **Dado** una ruta del presupuesto que sale del repo, **cuando** corre el análisis, **entonces** para sin leerla.

### H5 — Reproducir el reporte en local (P2)

Un revisor duda de un reporte. Corre la CLI en su máquina, con la misma base y la misma cabeza, y obtiene el mismo
hash que publicó la Action.

**Por qué esta prioridad:** un número que no se puede reproducir no se discute: se ignora.

**Prueba independiente:** dos corridas en procesos distintos, desde rutas distintas y con finales de línea distintos,
dan el mismo hash.

**Escenarios:**

1. **Dado** la misma entrada, **cuando** corre dos veces en procesos distintos, **entonces** el hash es el mismo.
2. **Dado** la misma entrada en otra carpeta, **cuando** corre, **entonces** el hash es el mismo.
3. **Dado** la misma entrada con finales de línea de Windows (CRLF), **cuando** corre, **entonces** el hash es el
   mismo.
4. **Dado** el resumen pedido en inglés, **cuando** corre, **entonces** el hash es el mismo que en español.
5. **Dado** un repo sin base, **cuando** corre la CLI, **entonces** da la foto actual sin delta.

## Casos límite

- **Alias:** dos funcionalidades pueden usar el mismo consumo declarado (la sesión completa y la de prueba). Cada una
  cuenta con su volumen.
- **Archivo nuevo o borrado:** un consumo que no existe en la base sale como nuevo, con el antes vacío. Uno que no
  existe en la cabeza sale como retirado.
- **Corridas simuladas:** no cuentan como costo real. Si solo hay corridas simuladas, la funcionalidad sale sin costo
  medido.
- **Modalidad sin precio:** una imagen enviada a un modelo que solo tiene precio de texto se cobra al precio de texto,
  como lo hace el sitio, y sale una nota.
- **Contexto largo:** una llamada cuya entrada pasa el umbral del modelo se cobra con el precio de contexto largo.
- **Delta negativo:** un prompt más corto baja el costo después. Nunca da hallazgos.
- **Presupuesto nuevo:** si la base no tiene presupuesto, el de la cabeza manda en los dos lados y no sale aviso de
  cambio.
- **Base inalcanzable:** si el ref de la base no existe en el checkout, la herramienta para con un mensaje que dice
  cómo traer el historial.
- **Más de 10 anotaciones por nivel:** GitHub muestra hasta 10 por nivel en cada paso. Las demás quedan en el
  resumen.

## Requisitos

### El presupuesto

- **FR-5601** El presupuesto es un archivo del repo analizado, `.costo-llm.yml` por defecto, con una versión de
  formato.
- **FR-5602** El formato es un subconjunto de YAML documentado: mapas, listas, escalares, comillas, comentarios y
  mapas o listas en línea. También se acepta JSON.
- **FR-5603** La tabla de precios da, por modelo, su proveedor y el precio de entrada y de salida por millón de
  tokens.
- **FR-5604** Un modelo puede sumar precios por modalidad (audio, imagen), un precio de contexto largo con su umbral y
  una fecha de vigencia.
- **FR-5605** Cada proveedor declara la URL de la fuente de sus precios y la fecha en que se revisaron.
- **FR-5606** Cada funcionalidad declara qué consumo usa, su línea y su volumen por día o por mes.
- **FR-5607** El mes cuenta 30 días (P-5608).
- **FR-5608** Cada tope declara su periodo (corrida, día o mes), su monto en USD y su clase (techo o meta).
- **FR-5609** Un tope puede filtrar por funcionalidades, por línea y por proveedor.
- **FR-5610** Un presupuesto inválido detiene el análisis con un mensaje que nombra el archivo, la línea y el
  problema.
- **FR-5611** Son inválidos:
  - una clave desconocida o repetida;
  - un tope, un prompt o una funcionalidad que nombra algo que no existe;
  - una ruta absoluta o que sale del repo;
  - un número negativo o un periodo desconocido.

### Lo que lee del repo

- **FR-5612** Lee los consumos típicos declarados: modelo, tokens de entrada y de salida por modalidad, llamadas por
  corrida y llamadas adicionales a otros modelos.
- **FR-5613** Los consumos se leen de TypeScript o JavaScript sin ejecutarlos, con un lector estático de literales
  que resuelve constantes del mismo archivo, o de JSON o YAML.
- **FR-5614** Lo que el lector estático no entiende sale como aviso con su archivo y su línea.
- **FR-5615** De los resultados de evals toma la corrida más reciente que no sea simulada y su costo reportado.
- **FR-5616** Si un resultado de evals trae tokens, el reporte los muestra junto al costo.
- **FR-5617** Estima los tokens de cada prompt del presupuesto, en la base y en la cabeza, con un contador propio,
  aproximado, documentado y con nombre de versión.
- **FR-5618** Un prompt puede ser un archivo entero o una constante de texto de un archivo TypeScript o JavaScript,
  también una lista de textos unida con `join`.
- **FR-5619** La diferencia de tokens de un prompt se suma a la entrada de cada corrida de las funcionalidades que lo
  usan, por sus llamadas por corrida.
- **FR-5620** Si el PR también cambia el consumo declarado de una funcionalidad, el estimado del prompt no se le suma.
- **FR-5621** La base se lee de un ref de git o de una carpeta. Sin base, el reporte da solo la foto de la cabeza.

### El cálculo

- **FR-5622** El costo de una corrida suma, por llamada y por modalidad, los tokens por su precio.
- **FR-5623** Una modalidad sin precio se cobra al precio de texto del modelo y deja una nota.
- **FR-5624** El costo por día y por mes es el costo por corrida por el volumen.
- **FR-5625** El dinero se calcula con enteros, sin coma flotante, y se redondea a micro-USD solo al reportar.
- **FR-5626** El antes y el después se calculan con el presupuesto de la cabeza (P-5603).

### El veredicto

- **FR-5627** Cada tope sale en uno de cuatro estados: dentro, pasado por el PR, ya pasado y peor, ya pasado y no
  peor.
- **FR-5628** Un techo pasado por el PR, o ya pasado y peor, da un error (P-5604).
- **FR-5629** Un techo ya pasado y no peor da una advertencia.
- **FR-5630** Una meta nunca da un error.
- **FR-5631** Un modelo sin precio que entra con el PR da un error. Uno que ya estaba en la base da una advertencia
  (P-5606).
- **FR-5632** Si el PR cambia el presupuesto, sale una advertencia con los topes y los precios que cambian.
- **FR-5633** Con fecha de referencia, un precio vencido da una advertencia.
- **FR-5634** Con fecha de referencia, un precio revisado hace más días de los que permite el presupuesto da una
  advertencia (P-5609).
- **FR-5635** En modo informar la salida es 0. En modo fallar es 1 si hay algún error. Un presupuesto inválido o una
  base inalcanzable dan 2 en los dos modos.

### La salida

- **FR-5636** El reporte JSON lleva versión de esquema, funcionalidades, topes, prompts, hallazgos, totales,
  veredicto y hash.
- **FR-5637** El reporte JSON no lleva la hora de la corrida, rutas absolutas ni datos del entorno.
- **FR-5638** El hash es el SHA-256 del reporte en forma canónica, sin el propio hash.
- **FR-5639** Las entradas se leen con los finales de línea normalizados.
- **FR-5640** El resumen en Markdown, en español o en inglés, trae el veredicto, los topes, las funcionalidades que
  cambian, los prompts que cambian y los avisos.
- **FR-5641** Las anotaciones del PR usan los comandos de flujo de GitHub, con archivo y línea, hasta 10 por nivel.
- **FR-5642** En modo informar, los errores se anotan como advertencias.
- **FR-5643** La Action escribe el resumen del job, el JSON en la carpeta temporal del runner y cuatro salidas: el
  veredicto, el hash, el delta del mes y la ruta del JSON.

### El producto

- **FR-5644** El núcleo es puro: no usa red ni sistema de archivos. La CLI y la Action le pasan lo que leen.
- **FR-5645** El paquete no tiene dependencias de ejecución.
- **FR-5646** La Action no depende de `@actions/core`: lee sus entradas del entorno y escribe los comandos a mano.
- **FR-5647** El repo trae README en español y en inglés, cada uno con una sección «Cómo se usa».
- **FR-5648** El repo trae licencia MIT.
- **FR-5649** El repo queda local, sin remoto ni push, hasta P-5601.

### En el sitio

- **FR-5650** El sitio tiene su presupuesto de ejemplo con el techo de 25 USD y la meta de 10 USD al mes de la 043.
- **FR-5651** Sus precios son los de la tabla de precios del sitio, con su fuente y su fecha.
- **FR-5652** Sus funcionalidades son las líneas de gasto del tablero de la 045, con el volumen de peor caso que
  dejan pasar los topes diarios globales (P-5605).
- **FR-5653** Una prueba del sitio falla si el presupuesto de ejemplo se separa de los precios, del libro de la 043 o
  de los topes diarios.
- **FR-5654** El reporte de la CLI sobre el sitio queda en «Cómo quedó».
- **FR-5655** El sitio no tiene workflow de `costo-llm` en esta ola (P-5602). Cambió el 10 de diciembre de 2026: con el
  repo público y su release, el sitio suma `.github/workflows/costo-llm.yml`, en modo informar.

## Entidades clave

- **Presupuesto:** el archivo de datos con precios, funcionalidades, fuentes, prompts y topes.
- **Funcionalidad:** algo del producto que llama a modelos, con su consumo, su línea y su volumen.
- **Consumo:** los tokens de una corrida, por modelo, por lado y por modalidad, con sus llamadas.
- **Corrida:** un uso de la funcionalidad: una pregunta, una comparación, una sesión o una batería de evals.
- **Tope:** un monto en USD por corrida, por día o por mes, que es techo (bloquea) o meta (avisa).
- **Foto:** el costo de todas las funcionalidades con los archivos de un lado, base o cabeza.
- **Hallazgo:** un código, una severidad, un archivo, una línea y sus datos. Los mensajes salen de él en cada idioma.

## Criterios de éxito

- **SC-5601** Dos corridas con la misma entrada, en procesos distintos, dan el mismo hash.
- **SC-5602** La misma entrada en otra carpeta da el mismo hash.
- **SC-5603** La misma entrada con finales de línea CRLF da el mismo hash.
- **SC-5604** El resumen en inglés deja el hash igual al del resumen en español.
- **SC-5605** El costo por corrida de cada consumo típico del sitio es igual, al micro-USD, al que calcula el propio
  sitio.
- **SC-5606** El lector estático lee la declaración de consumos típicos del sitio sin ningún aviso.
- **SC-5607** El análisis del sitio con la CLI local tarda 2 s o menos.
- **SC-5608** Cada uno de los cuatro estados de un tope tiene una prueba en modo fallar.
- **SC-5609** Cada uno de los cuatro estados de un tope tiene una prueba en modo informar.
- **SC-5610** El código fuente del repo nuevo no importa módulos de red ni llama a `fetch`.
- **SC-5611** Tipos, lint y pruebas del repo nuevo pasan en verde.
- **SC-5612** El historial del repo nuevo no trae rutas locales, correos distintos del del autor ni nombres
  prohibidos.

## No incluye

- Medir el gasto real con la API de facturación de cada proveedor: la herramienta no usa la red.
- Contar tokens con el tokenizador de cada proveedor. El contador es propio y aproximado, y sirve para deltas.
- Ejecutar el código del repo para leer sus consumos o sus prompts.
- Prompts que se arman en tiempo de ejecución desde contenido o desde una base de datos.
- Topes sobre el delta, como «ningún PR sube el mes más de 10 %».
- Monedas distintas del USD.
- Comentarios en el PR con la API de GitHub. El resumen del job y las anotaciones no necesitan token.
- El workflow en el sitio, el repo público, el release y el Marketplace (P-5601, P-5602 y P-5611).
- Una estación en la ruta o una tarjeta del AI Lab (P-5612).
- Cambiar los topes diarios o el libro de la 043. El reporte sobre el sitio los describe, no los toca.

## Costo y topes

- **API de modelos:** 0 USD. La herramienta no llama a ningún modelo, y sus pruebas tampoco.
- **CI:** cuando exista el repo público, un job de GitHub Actions por PR, que solo lee archivos.

## Estación en la ruta de 10 minutos

No hay estación ni tarjeta en esta ola (P-5612). La 056 es una herramienta de ingeniería. Su lugar natural es el
tablero de ingeniería, cuando exista el release.

## Supuestos

- Los consumos típicos del sitio se declaran como un objeto literal con constantes del mismo archivo, sin funciones
  ni cálculos.
- Los resultados de evals del sitio guardan una lista de corridas con su fecha, si son simuladas y su costo en USD.
- Un runner de GitHub tiene git y Node 24. El checkout del PR trae el historial de la base cuando se pide con
  profundidad completa.
- El volumen de peor caso del sitio no es un pronóstico de visitas: es lo máximo que dejan pasar sus topes diarios
  globales.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-5601 | ¿Se crea el repo público `costo-llm` en GitHub? | No, hasta el sí explícito del autor. El repo queda local |
| P-5602 | ¿Se agrega el workflow al sitio? | No, hasta que exista el repo público y su release. Existen desde el 10 de diciembre de 2026, y el workflow entró en modo informar |
| P-5603 | ¿Qué presupuesto manda si el PR lo cambia? | El de la cabeza, en los dos lados, para que el delta mida solo el cambio del código. El cambio del presupuesto sale como advertencia |
| P-5604 | ¿Un techo que ya estaba pasado bloquea el PR? | Solo si el PR sube el costo que cubre (trinquete). Si no lo sube, advertencia |
| P-5605 | ¿Qué volumen usa el presupuesto del sitio? | El peor caso: los topes diarios globales de cada línea de gasto, con las pruebas sin cuenta contadas como sesiones completas |
| P-5606 | ¿Un modelo sin precio bloquea? | Solo si entra con el PR. Si ya estaba, advertencia |
| P-5607 | ¿Idioma por defecto del resumen? | Español, con inglés por opción |
| P-5608 | ¿Cuántos días tiene el mes? | 30, fijo, para que el reporte no dependa del calendario |
| P-5609 | ¿Un precio vencido o viejo bloquea? | No: advertencia. Sin fecha de referencia no se revisa |
| P-5610 | ¿Cuántas corridas de evals al mes cuenta el sitio? | Ninguna declarada: salen como no cuantificadas hasta que haya corridas reales |
| P-5611 | ¿Se publica en el Marketplace de GitHub? | No, hasta P-5601 |
| P-5612 | ¿Tiene estación en la ruta o tarjeta en el AI Lab? | No en esta ola |
| P-5613 | ¿El sitio suma un techo diario? | Sí, de 25 USD: con los topes diarios llenos, un día no debe gastar más que el techo del mes |

## Cómo quedó (2 de diciembre de 2026)

Construida por la línea L15 en la rama `lane/056-costo`, desde la etiqueta `041-base-ola5`, con las preguntas abiertas
en su valor por defecto. La línea no modifica archivos compartidos del sitio, así que no hay commits `base(056):`.

**El repo nuevo `costo-llm`** queda local, sin remoto, sin push y sin etiqueta, con la identidad del autor y siete
commits:
1. `chore`: proyecto, licencia MIT y herramientas con versiones exactas;
2. `feat(core)`: dinero en enteros, SHA-256 propio, YAML acotado, lector de literales y contador `aprox-1`;
3. `feat(core)`: presupuesto, foto, comparación y reporte, con el resumen y las anotaciones en dos idiomas;
4. `feat`: CLI y GitHub Action sin `@actions/core`;
5. `build`: `dist/` versionado, reproducibilidad y guardas de seguridad;
6. `docs`: README en español y en inglés, con «Cómo se usa», un presupuesto y un workflow de ejemplo;
7. `perf(io)`: la base de git en una sola llamada a `git cat-file --batch` (ver abajo).

**Ajustes que salieron al construir.**
- **La base en una sola llamada a git.** La primera versión hacía un `git show` por archivo, y en esta máquina cada
  proceso de git cuesta cientos de milisegundos. Ahora la CLI y la Action leen del presupuesto qué archivos va a pedir
  el análisis y los traen juntos.
- **`vite` como dependencia de desarrollo explícita.** npm 11.4.1 se cae al resolver las dependencias pares opcionales
  de Vitest 5, así que el repo instala con `legacy-peer-deps` y declara `vite` 8.3.5, el mismo del sitio.
- **Auditoría.** `npm audit` da 7 vulnerabilidades moderadas en `typescript-eslint` 8.72.1 (por `minimatch`), solo de
  desarrollo. Se dejó la versión del sitio; ninguna es alta ni crítica.
- **Los motivos del lector estático** («llamada a una función», «plantilla con expresiones») salen en español también
  en el resumen en inglés.

**El reporte de la CLI sobre el sitio** (`costo-llm check --base 041-base-ola5 --as-of 2026-12-02`), en modo informar.
El JSON está en [reporte-sitio.json](./reporte-sitio.json). En modo fallar también sale con 0: el único tope pasado
ya lo estaba en la base.

#### Costo de LLM: pasa con avisos

modo informar · código de salida 0

**Mes estimado:** 584,67 → 584,67 USD (±0,00) · **Día estimado:** 19,49 → 19,49 USD (±0,00) · 6 sin volumen

##### Topes

| Tope | Clase | Periodo | Límite (USD) | Antes | Después | Delta | Estado |
|---|---|---|---|---|---|---|---|
| techo-mensual | techo | por mes | 25,00 | 584,67 | 584,67 | ±0,00 | ya pasado, el PR no lo empeora |
| meta-mensual | meta | por mes | 10,00 | 584,67 | 584,67 | ±0,00 | ya pasado, el PR no lo empeora |
| techo-diario | techo | por día | 25,00 | 19,49 | 19,49 | ±0,00 | dentro |

##### Funcionalidades que cambian

Ninguna funcionalidad cambia de costo.

##### Hallazgos

- **Advertencia** `limit-over` `.costo-llm.yml:82`: El techo «techo-mensual» por mes ya estaba pasado; el PR no lo empeora: 584,67 → 584,67 USD, tope 25,00 USD.
- **Nota** `evals-no-real-run` `content/ailab/evals/results.json`: «evals-mini-cherced» no tiene corridas reales de evals (0 simuladas): no hay costo medido.
- **Nota** `evals-no-real-run` `content/ailab/gates/results.json`: «evals-gates» no tiene corridas reales de evals (0 simuladas): no hay costo medido.
- **Nota** `evals-no-real-run` `content/ailab/kb/evals/results.json`: «evals-kb» no tiene corridas reales de evals (0 simuladas): no hay costo medido.
- **Nota** `evals-no-real-run` `content/ailab/professions/despacho/results.json`: «evals-despacho» no tiene corridas reales de evals (0 simuladas): no hay costo medido.
- **Nota** `evals-no-real-run` `content/ailab/professions/obra/results.json`: «evals-obra» no tiene corridas reales de evals (0 simuladas): no hay costo medido.
- **Nota** `evals-no-real-run` `content/ailab/pyme/evals/results.json`: «evals-pyme» no tiene corridas reales de evals (0 simuladas): no hay costo medido.
- **Nota** `goal-over` `.costo-llm.yml:85`: La meta «meta-mensual» por mes ya estaba pasada; el PR no la empeora: 584,67 → 584,67 USD, tope 10,00 USD.
- **Nota** `modality-fallback` `.costo-llm.yml:17`: «gemini-3.8-flash» no tiene precio de entrada para image: se cobra al precio de texto.
- **Nota** `unused-usage` `lib/ai/models.ts`: Consumos declarados que ninguna funcionalidad del presupuesto usa: A10, A12, A8, B1, K1, O1, diagram, listen, obra, pixel, spec, summary.

<details><summary>Todas las funcionalidades (23)</summary>

| Funcionalidad | Línea | Origen | Por corrida | Volumen | Por día | Por mes | Proveedores |
|---|---|---|---|---|---|---|---|
| A6 | ai-lab | consumo | 0,0120 | 50 al día | 0,6000 | 18,00 | gemini |
| A7 | ai-lab | consumo | 0,0105 | 100 al día | 1,05 | 31,50 | gemini |
| A8 (shot) | ai-lab | consumo | 0,0128 | 60 al día | 0,7695 | 23,09 | gemini |
| A9 | ai-lab | consumo | 0,0056 | 100 al día | 0,5625 | 16,88 | gemini |
| B1 (pymeTurn) | ai-lab | consumo | 0,0042 | 30 al día | 0,1266 | 3,80 | gemini |
| K1 (kb) | ai-lab | consumo | 0,0038 | 20 al día | 0,0750 | 2,25 | gemini |
| O1 (despacho) | ai-lab | consumo | 0,0083 | 10 al día | 0,0825 | 2,48 | gemini |
| P1 | ai-lab | consumo | 0,0679 | 20 al día | 1,36 | 40,76 | gemini |
| V5 | mini-cherced | consumo | 0,1022 | 20 al día | 2,04 | 61,29 | gemini |
| V5-trial (V5) | mini-cherced | consumo | 0,1022 | 15 al día | 1,53 | 45,97 | gemini |
| V6 | ai-lab | consumo | 0,0705 | 30 al día | 2,12 | 63,45 | gemini |
| arena | ai-lab | consumo | 0,0359 | 10 al día | 0,3594 | 10,78 | claude, gemini, openai |
| code | ai-lab | consumo | 0,0116 | 80 al día | 0,9300 | 27,90 | gemini |
| cover | panel | consumo | 0,0672 | 12 al día | 0,8062 | 24,18 | gemini |
| evals-despacho | evals | evals | — (sin corrida real) | — | — | — | — |
| evals-gates | evals | evals | — (sin corrida real) | — | — | — | — |
| evals-kb | evals | evals | — (sin corrida real) | — | — | — | — |
| evals-mini-cherced | evals | evals | — (sin corrida real) | — | — | — | — |
| evals-obra | evals | evals | — (sin corrida real) | — | — | — | — |
| evals-pyme | evals | evals | — (sin corrida real) | — | — | — | — |
| gates | ai-lab | consumo | 0,0403 | 6 al día | 0,2417 | 7,25 | claude, gemini, openai |
| listen (listenChunk) | blog | consumo | 0,0036 | 600 al día | 2,19 | 65,61 | gemini |
| panel | panel | consumo | 0,0233 | 200 al día | 4,65 | 139,50 | gemini |

</details>

Reporte `costo-llm/report@1` · contador `aprox-1` · fecha de referencia 2026-12-02 · `sha256:b883c0a3ec1b5f44b5e2124b05da47d922c442f811e5b8c1e3cea605b6e06371`

**Lo que el reporte dice del sitio.** Es el peor caso, no un pronóstico (P-5605): si todos los topes diarios globales
se llenan, el sitio gastaría 19,49 USD en un día y 584,67 USD en un mes de 30 días, unas 23 veces el techo de 25 USD.
Lo que lo impide es el libro de la 043, que corta en 25 USD: un solo día lleno se come el 78 % del techo del mes. El
techo diario de 25 USD (P-5613) queda dentro. Las líneas más pesadas en el peor caso son el panel (139,50 USD al mes),
la voz de los posts (65,61), los subtítulos (63,45) y Mini Cherced (61,29 con cuenta y 45,97 de prueba). Las seis
baterías de evals no tienen corridas reales publicadas, así que no tienen costo medido ni entran en los totales
(P-5610). La línea no cambia ningún tope del sitio: el reporte lo describe.

**Un ensayo en una copia temporal** (no es un cambio del sitio): sumar una regla de una frase a `KB_SYSTEM` da 54
tokens más según `aprox-1`. Por las 4 llamadas de cada pregunta son 216 tokens, que suben K1 de 0,003750 a 0,003912
USD por pregunta y el mes en 0,0972 USD. Como el techo mensual ya está pasado en el peor caso, el tope queda «ya
pasado y peor» y, en modo fallar, el PR saldría en rojo. Con el volumen de peor caso, la guarda bloquearía cualquier
aumento: por eso el ejemplo del sitio va en modo informar y sin workflow hasta que el autor decida P-5605 y P-5602.

**Los criterios de éxito.**
- **SC-5601 a SC-5604:** una prueba corre la CLI construida en procesos distintos, desde otra carpeta, con finales de
  línea CRLF y en inglés, y pide el mismo hash. Las tres corridas sobre el sitio dieron el mismo hash.
- **SC-5605:** las 17 funcionalidades de consumo del sitio dan, al micro-USD, el mismo costo por corrida que
  `typicalCostUsd` del sitio, corrido con Node 22 sobre una copia de `pricing.ts` y `models.ts` en el scratchpad.
- **SC-5606:** el lector estático lee las 28 claves de `TYPICAL_USE` sin ningún valor «no leído».
- **SC-5607 (sin cerrar):** el análisis en proceso tarda de 22 a 27 ms, y de 0,4 a 1,2 s con la lectura de git. La
  CLI completa tardó de 4,3 a 6,0 s porque la máquina estaba cargada por otras sesiones: un `node -e 0` vacío tardaba
  de 2,8 a 4,4 s en la misma tanda. Falta medir en una máquina quieta.
- **SC-5608 y SC-5609:** los cuatro estados de techo y de meta tienen pruebas en los dos modos.
- **SC-5610:** una prueba revisa que el código no importe módulos de red, no llame a `fetch` ni evalúe código, y que
  la única llamada a procesos sea git sin shell.
- **SC-5611:** tipos, lint, pruebas y build en verde en el repo nuevo, con Node 22.16.
- **SC-5612:** un script del scratchpad recorre los siete commits (autor, mensajes, rutas y líneas agregadas): sin
  rutas locales, sin correos distintos del del autor (salvo la línea `Co-Authored-By` que pide la casa) y sin nombres
  prohibidos.

**Pruebas del sitio.** `tests/unit/costo` (7 pruebas) amarra el presupuesto a `MODEL_PRICES` y `PRICE_SOURCES`, al
techo y la meta de la 043, a las líneas de gasto de `spendToday` con su costo y al tope diario global que nombra el
comentario de cada funcionalidad, a las seis baterías de la 045 y al prompt de la base de conocimiento. Se probó que
falla al cambiar un precio o un volumen. También pasan las pruebas que leen `specs/`, el lint y los tipos.

**Lo que hace el integrador.**
- Nada en el registro de estaciones, en la instrucción de Mini Cherced, en i18n ni en el sitemap: la línea no los toca.
- El workflow del sitio, cuando existan el repo público y su release (P-5601 y P-5602). El ejemplo está en el README
  del repo nuevo.
- Opcional, si el autor lo pide: una línea en el tablero de ingeniería que enlace el reporte (P-5612).

**Lo que necesita el autor.**
- **P-5601:** el sí para crear el repo público `costo-llm` y su release.
- **P-5602:** el workflow en el sitio, después del release.
- **P-5605:** qué volumen usa el presupuesto del sitio. Con el peor caso, el techo mensual queda pasado de entrada.
- **P-5613:** si se queda el techo diario de 25 USD.
- Confirmar o cambiar las demás (P-5603, P-5604, P-5606 a P-5612) en su valor por defecto.
- Repetir la medición de SC-5607 en una máquina quieta.

## Cómo quedó la publicación (10 de diciembre de 2026)

El autor dijo «Sí, público» a P-5601.
- **Repo:** [CHERCED-DEV/costo-llm](https://github.com/CHERCED-DEV/costo-llm), público, con licencia MIT. Sus 7
  commits van firmados con el correo personal del autor.
- **Release:** la etiqueta `v0.1.0` (06878ed), con su [release](https://github.com/CHERCED-DEV/costo-llm/releases/tag/v0.1.0).
- **Revisiones antes de publicar:** ningún nombre de la lista privada, ni del proyecto de referencia, URL de vista previa,
  ruta `privado/` o correo en sus 107 archivos. Las 129 pruebas pasan, y `npm run build` reproduce el `dist`
  versionado sin diferencias.
- **El sitio:** `.github/workflows/costo-llm.yml` corre la Action, fijada por SHA, en cada PR y en cada push a `dev` que
  toque `lib/ai/**`, los topes, los resultados de evals o el presupuesto. Va en modo informar y con
  `continue-on-error`, como Cotejo: con el volumen de peor caso (P-5605), el techo mensual ya está pasado y el modo
  fallar bloquearía cualquier aumento.
- **Primera lectura real:** P-5804 sube la A6 de 0,0120 a 0,0146 USD por corrida. En el peor caso son +3,83 USD al mes,
  y la CLI lo marca como «ya pasado y el PR lo empeora». El freno real sigue siendo el libro mensual de la 043.
- **Sigue abierto:** el Marketplace (P-5611) y el tiempo de la CLI en una máquina quieta (SC-5607).
