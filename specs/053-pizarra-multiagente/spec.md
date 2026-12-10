# 053 — Pizarra multiagente con concurrencia optimista

Pedido del autor, 29 de noviembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 4, línea L12). Para el
entrevistador de AI Engineer o de backend que quiere ver, en un minuto, por qué varios agentes no pueden escribir a
ciegas en un estado compartido y cómo se resuelve. No depende de otra spec de la ola: no usa modelos ni el puerto de la
[043](../043-tres-proveedores-y-arena/spec.md).

Estado final: aprobada por el autor el 10 de diciembre de 2026, con sus preguntas abiertas en su valor por defecto.

Estado: provisional, 29 de noviembre de 2026.

Arranca con sus preguntas abiertas en su valor por defecto. El autor la confirma, la cambia o la tumba al revisar
([aprobacion.md](../041-pruebame-en-vivo/aprobacion.md)).

## Qué hace

Tres agentes simulados (un planificador, un redactor y un crítico) escriben las notas de la versión 2.4 de una app de
tareas inventada. Lo hacen en una pizarra compartida de cuatro tarjetas, a través de una API de recursos. Cada agente
lee una tarjeta, piensa un rato y escribe la tarjeta entera con su aporte. Mientras piensa, otro puede haber escrito.

- **Sin versiones** (gana la última escritura), la API acepta todo. Un agente que escribe con lo que leyó hace rato borra
  sin saberlo lo que otro escribió en el medio. Nadie recibe un error, y la demo cuenta y señala cada escritura perdida.
- **Con versiones** (concurrencia optimista), cada lectura trae la versión en un `ETag` y cada escritura manda la
  versión que leyó en `If-Match`. Si alguien escribió antes, la API responde 409 con el estado actual y no cambia nada.
  El agente mezcla su aporte sobre ese estado y reintenta, o cede si su cambio ya no tiene sentido. Cero escrituras
  perdidas, con los 409 a la vista.

Una caja de cristal muestra cada pedido y su respuesta en una línea de tiempo que se pausa y avanza paso a paso. La
corrida depende de una semilla: la misma semilla da siempre la misma secuencia de conflictos. Todo corre en el navegador,
sin red, sin modelo y sin gasto.

## Qué prueba en la entrevista

- **Prueba 1, agentes que funcionan:** varios agentes sobre un estado compartido sin perder trabajo, con una regla de
  coordinación que se ve y se puede probar, no con la esperanza de que no choquen.
- **Prueba 3, código de calidad:** la API se prueba como un contrato HTTP (métodos, encabezados, códigos y cuerpos de
  error), y el motor es determinista, así que una prueba fija el resultado de una semilla.
- **Públicos:**
  - el AI Engineer, que coordina agentes con memoria o tablero compartido;
  - el backend senior, que reconoce el problema de la actualización perdida y su solución estándar en HTTP.

## Caso de negocio o valor

- **Problema:** cuando varios agentes (o varias personas, o varios servicios) leen, piensan y escriben sobre el mismo
  recurso, la última escritura borra en silencio a las anteriores. En un sistema multiagente pasa más, porque cada
  agente «piensa» segundos entre leer y escribir.
- **Qué muestra:** el patrón más barato que lo evita (versión en la lectura, condición en la escritura y reintento en el
  cliente), sin locks, sin colas y sin infraestructura nueva. También dice cuándo no alcanza.
- **Cómo se mide en la demo:** con los contadores de las dos corridas de la misma semilla, puestos lado a lado.

## Historias de usuario

### H1 — Ver cómo se pierden escrituras sin versiones (P1)

El entrevistador abre la tarjeta, deja el modo «Sin versiones» y pulsa reproducir. Ve a los tres agentes escribir y, al
final, las escrituras que la API confirmó y que ya no están en la pizarra, cada una con quién la pisó.

**Por qué esta prioridad:** es el problema. Sin verlo, la solución no se entiende.

**Prueba independiente:** con la semilla por defecto, el motor sin versiones termina con al menos dos escrituras
perdidas, y cada una corresponde a un aporte que la API confirmó con 200 o 201 y que no está en el estado final.

**Escenarios:**

1. **Dado** el modo sin versiones, **cuando** un agente escribe una tarjeta con lo que leyó antes de que otro la
   cambiara, **entonces** la API responde 200 y el aporte del otro desaparece.
2. **Dado** ese aporte desaparecido, **cuando** el entrevistador mira la tarjeta, **entonces** lo ve tachado, marcado
   como «perdida» y con el nombre del agente que lo pisó.
3. **Dado** que dos agentes crean la misma tarjeta sin versiones, **cuando** llega la segunda creación, **entonces** la
   API la acepta y la primera se pierde.

### H2 — Ver los 409 y cómo mezclan o ceden los agentes (P1)

El entrevistador cambia a «Con versiones» con la misma semilla y vuelve a reproducir. Ve los 409 con la versión que
mandó el agente y la que tenía la API. Después de cada uno, el agente mezcla su aporte y reintenta, o cede.

**Por qué esta prioridad:** es la solución, y es lo que el entrevistador viene a ver.

**Prueba independiente:** con la semilla por defecto, el motor con versiones termina con cero escrituras perdidas, al
menos un 409 que termina en mezcla, al menos uno que termina en cesión y al menos un 412.

**Escenarios:**

1. **Dado** el modo con versiones, **cuando** un agente escribe con una versión vieja, **entonces** la API responde 409
   con el estado actual y su versión, y la tarjeta no cambia.
2. **Dado** un 409 sobre un aporte que se puede sumar, **cuando** el agente lo recibe, **entonces** mezcla su aporte
   sobre el estado actual y reintenta con la versión nueva.
3. **Dado** un 409 sobre una aprobación, **cuando** el crítico ve que lo que iba a aprobar cambió, **entonces** cede y no
   aprueba algo que no leyó.
4. **Dado** que dos agentes crean la misma tarjeta con `If-None-Match: *`, **cuando** llega la segunda, **entonces** la
   API responde 412 y el agente suma su aporte a la tarjeta que ya existe.

### H3 — Abrir la caja de cristal y avanzar paso a paso (P1)

El entrevistador pausa en un 409 y avanza paso a paso. Cada línea dice el tiempo simulado, el agente, el método, la ruta,
la versión enviada, el código y la versión nueva. Los pasos locales (mezcla y cesión) también aparecen.

**Por qué esta prioridad:** sin la caja de cristal, los contadores son una afirmación. Con ella, son evidencia.

**Prueba independiente:** la línea de tiempo tiene una línea por evento del motor, en el mismo orden, y el cursor
cambia la pizarra y los contadores al estado de ese paso.

**Escenarios:**

1. **Dado** una corrida en pausa, **cuando** pulsa «Paso», **entonces** aparece una línea más, la pizarra muestra el
   estado después de ese evento y los contadores se actualizan.
2. **Dado** una línea de un 409, **cuando** la lee, **entonces** ve `If-Match` con la versión vieja, el 409 y la versión
   actual.

### H4 — Cambiar la semilla y repetir (P2)

El entrevistador cambia la semilla o pide otra. La corrida cambia, y si vuelve a la misma semilla, vuelve la misma
secuencia.

**Por qué esta prioridad:** demuestra que el resultado no es un guion amañado y que se puede reproducir en una prueba.

**Prueba independiente:** dos corridas con la misma semilla y el mismo modo producen la misma lista de eventos.

**Escenarios:**

1. **Dado** la semilla 7, **cuando** corre dos veces, **entonces** las dos líneas de tiempo son idénticas.
2. **Dado** cualquier semilla, **cuando** corre con versiones, **entonces** pierde cero escrituras.

### H5 — Llevarse el patrón (P2)

Un bloque «Para pegar» explica el patrón en pocas líneas y dice cuándo no basta. Un botón lo copia.

**Por qué esta prioridad:** es lo que el entrevistador se lleva al acta. La demo funciona sin él.

**Prueba independiente:** el bloque está en ES y EN, nombra `ETag`, `If-Match` y el 409, y nombra al menos tres casos
en los que no basta.

**Escenarios:**

1. **Dado** el bloque, **cuando** pulsa «Copiar», **entonces** el texto queda en el portapapeles y la pantalla lo
   anuncia.

### H6 — Sin JavaScript (P3)

Sin JavaScript, la tarjeta explica la idea y muestra una corrida estática de la semilla por defecto: los contadores de
los dos modos y los intercambios alrededor del primer conflicto de cada uno.

**Por qué esta prioridad:** el AI Lab entrega su contenido principal desde el servidor (principio IV). No cambia la
demo.

**Prueba independiente:** el HTML de la página, sin JavaScript, trae la explicación, los dos juegos de contadores y la
marca de corrida simulada.

**Escenarios:**

1. **Dado** un navegador sin JavaScript, **cuando** abre el AI Lab, **entonces** la tarjeta A14 muestra la explicación,
   la corrida estática y el aviso de que la demo necesita JavaScript.

## Casos límite

- **Una tarjeta que no existe:** leerla da 404. Un agente que quiere aportar a una tarjeta que no existe cede.
- **Escritura sin `If-Match` con versiones:** la API responde 428 y no cambia nada.
- **`If-Match` mal escrito:** la API responde 400 con su código de error.
- **`If-Match` sobre una tarjeta que no existe:** la API responde 412.
- **Un `ETag` débil (`W/"3"`) en `If-Match`:** no coincide nunca, porque la comparación es fuerte.
- **Reintentos que se encadenan:** un agente reintenta como máximo tres veces la misma escritura. Si vuelve a chocar,
  cede y la línea de tiempo lo dice.
- **Un aporte borrado que vuelve:** sin versiones, un agente con una lectura vieja puede devolver un aporte que otro ya
  había borrado. La pérdida se cuenta sobre el estado de la pizarra en cada paso, así que el contador baja y la línea lo
  dice.
- **Semilla fuera de rango o vacía:** se usa la semilla por defecto.
- **Cambiar de modo o de semilla a mitad de corrida:** la corrida se reinicia en el paso cero.
- **Movimiento reducido:** la reproducción automática sigue, sin animaciones de entrada.

## Requisitos

### La pizarra y los agentes

- **FR-5301** La pizarra tiene cuatro tarjetas de las notas de la versión 2.4 de una app de tareas inventada: novedades,
  correcciones, riesgos y resumen. Cada tarjeta tiene id, estado, aportes y último autor.
- **FR-5302** El estado de una tarjeta es uno de cuatro: por hacer, en curso, en revisión y hecha.
- **FR-5303** Cada aporte tiene un id, un texto en ES y EN y el agente que lo escribió.
- **FR-5304** Hay tres agentes simulados por reglas, sin modelo: planificador, redactor y crítico. Cada uno sigue un guion
  fijo de intenciones sobre las tarjetas.
- **FR-5305** Hay tres intenciones:
  - **crear** una tarjeta con su primer aporte;
  - **aportar** a una tarjeta, con un cambio de estado opcional;
  - **aprobar** una tarjeta en revisión.
- **FR-5306** Un aporte o una creación que choca se mezcla: el agente suma su aporte al estado actual y aplica su cambio de
  estado solo si el estado actual lo admite.
- **FR-5307** Una aprobación que choca no se mezcla: el crítico cede, porque aprobaría un contenido que no leyó.
- **FR-5308** Un agente reintenta la misma escritura como máximo tres veces. A la cuarta vez que choca, cede.

### La API

- **FR-5309** La API expone la colección de tarjetas y cada tarjeta como recursos, con dos métodos: leer y reemplazar
  la tarjeta entera. Reemplazar una tarjeta que no existe la crea.
- **FR-5310** Leer la colección responde 200 con todas las tarjetas.
- **FR-5311** Leer una tarjeta que existe responde 200 con la tarjeta.
- **FR-5312** Leer una tarjeta que no existe, o pedir una ruta desconocida, responde 404.
- **FR-5313** Un método que el recurso no admite responde 405 y dice cuáles admite.
- **FR-5314** Un cuerpo que no es una tarjeta válida responde 400.
- **FR-5315** Todo error responde con el mismo cuerpo: un código estable legible por máquina y un mensaje.
- **FR-5316** Con versiones, cada tarjeta lleva un número de versión, que empieza en 1 y sube con cada escritura aceptada.
- **FR-5317** Con versiones, toda respuesta con una tarjeta lleva su versión en el encabezado `ETag`, como un `ETag`
  fuerte.
- **FR-5318** Con versiones, crear con `If-None-Match: *` una tarjeta que no existe responde 201 con su `ETag`.
- **FR-5319** Con versiones, crear con `If-None-Match: *` una tarjeta que ya existe responde 412 con la tarjeta actual y no
  cambia nada.
- **FR-5320** Con versiones, reemplazar con un `If-Match` que coincide responde 200 con la versión nueva.
- **FR-5321** Con versiones, reemplazar con un `If-Match` viejo responde 409 con la tarjeta actual y su versión, y no
  cambia nada.
- **FR-5322** Con versiones, reemplazar sin `If-Match` ni `If-None-Match` responde 428 y no cambia nada.
- **FR-5323** Con versiones, un `If-Match` sobre una tarjeta que no existe responde 412.
- **FR-5324** Con versiones, un `If-Match` o un `If-None-Match` mal formado responde 400.
- **FR-5325** Sin versiones, la API no manda `ETag`, ignora las precondiciones y la última escritura reemplaza la
  tarjeta entera: 201 si la crea y 200 si la reemplaza.
- **FR-5326** La API corre en la memoria de la página. Procesa un pedido a la vez, así que la comparación de versión y
  la escritura son atómicas.

### La corrida

- **FR-5327** El tiempo de la corrida es simulado: cada agente lee, piensa un tiempo sacado de la semilla y escribe. No
  depende del reloj ni del rendimiento del equipo.
- **FR-5328** La misma semilla y el mismo modo producen la misma secuencia de eventos.
- **FR-5329** La semilla es un entero de 1 a 9999. Vacía o fuera de rango, se usa la semilla por defecto.
- **FR-5330** Una escritura perdida es una escritura que la API confirmó con 200 o 201 y cuyo aporte ya no está en la
  pizarra.
- **FR-5331** El motor registra, en cada escritura sin versiones, qué aportes borró y de quién eran.

### La pantalla

- **FR-5332** Un interruptor accesible elige el modo: «Sin versiones» o «Con versiones». Por defecto, «Sin versiones».
- **FR-5333** Un campo elige la semilla, y un botón pide otra al azar.
- **FR-5334** Hay controles para reproducir, pausar, avanzar un paso y reiniciar, y un indicador de paso actual y
  total.
- **FR-5335** La pizarra muestra en cada paso, por tarjeta: estado, versión (o «sin versión»), aportes con su autor y
  aportes perdidos tachados con quién los pisó.
- **FR-5336** Cuatro contadores siguen el cursor: escrituras confirmadas, 409, reintentos y escrituras perdidas.
- **FR-5337** La caja de cristal tiene una línea por evento: tiempo simulado, agente, método, ruta, versión enviada,
  código y versión nueva o actual.
- **FR-5338** Los pasos locales (mezcla, cesión y aporte borrado) tienen su propia línea en la caja de cristal.
- **FR-5339** Una tabla pone lado a lado los contadores finales de los dos modos con la semilla actual.
- **FR-5340** Al terminar, una frase resume el resultado del modo actual.
- **FR-5341** Cada agente muestra qué hizo en el último paso.
- **FR-5342** Un bloque «Para pegar» explica el patrón y cuándo no basta, con un botón para copiarlo.
- **FR-5343** Sin JavaScript, la tarjeta muestra la explicación y una corrida estática de la semilla por defecto en los
  dos modos.
- **FR-5344** Todo va en ES y EN. Lo ficticio se marca como ficticio y los agentes se dicen simulados.
- **FR-5345** Funciona con teclado y lector de pantalla: controles nativos, la caja de cristal anuncia cada paso y los
  estados se dicen con texto, no solo con color.
- **FR-5346** En el celular de 390 px, todo va en una columna sin desplazamiento horizontal.
- **FR-5347** La demo no hace pedidos de red, no usa modelos y no guarda nada en el navegador.

### La ruta

- **FR-5348** La spec entrega su estación para la ruta de 10 minutos de la 042, con su texto de evidencia en ES y EN.

## Entidades clave

- **Tarjeta:** id, estado, aportes y último autor; con versiones, también su número de versión.
- **Aporte:** id, autor y texto en ES y EN.
- **Agente:** id, papel y guion de intenciones.
- **Intención:** crear, aportar o aprobar, con su tarjeta, su aporte y su cambio de estado.
- **Pedido:** método, ruta, precondición (`If-Match` o `If-None-Match`) y cuerpo.
- **Respuesta:** código, encabezados (`ETag`, `Location`, `Allow`) y cuerpo: una tarjeta, la colección o un error.
- **Evento:** un intercambio con la API, una mezcla o una cesión, con su tiempo simulado, su agente y el estado de la
  pizarra después.
- **Corrida:** modo, semilla, eventos y contadores.

## Criterios de éxito

- **SC-5301** Con versiones, cero escrituras perdidas en cada una de las semillas de 1 a 200.
- **SC-5302** Sin versiones, al menos una escritura perdida en cada una de las semillas de 1 a 200.
- **SC-5303** Con la semilla por defecto y sin versiones, al menos dos escrituras perdidas.
- **SC-5304** Con la semilla por defecto y con versiones, al menos un 409 que termina en mezcla, uno que termina en
  cesión y un 412.
- **SC-5305** Dos corridas con la misma semilla y el mismo modo dan eventos idénticos, en cada una de las semillas de 1
  a 200.
- **SC-5306** Cada código de la API (200, 201, 400, 404, 405, 409, 412 y 428) tiene una prueba con su cuerpo exacto.
- **SC-5307** Una corrida completa se calcula en menos de 50 ms en Node.
- **SC-5308** La demo no hace ningún pedido de red mientras corre.
- **SC-5309** Sin JavaScript, la tarjeta muestra los contadores de los dos modos.
- **SC-5310** Un entrevistador ve una escritura perdida y un 409 en un minuto o menos (cronometrado en la revisión del
  autor).

## Incluye

- La pizarra de cuatro tarjetas y los tres agentes simulados con su guion.
- La API de recursos en la memoria de la página, en los dos modos, con su contrato probado.
- La corrida con semilla, la caja de cristal paso a paso, los contadores y la tabla lado a lado.
- El bloque «Para pegar» y la corrida estática sin JavaScript.
- La tarjeta A14 del AI Lab en «Agentes y plugins» y su estación para la ruta.

## No incluye

- **Modelos de lenguaje:** los agentes son reglas. Un modelo no cambia el problema de concurrencia y sí agrega gasto y
  azar.
- **Un servidor:** la API no corre en una ruta del sitio, no guarda estado en el servidor y no tiene colección en la base
  (principio VIII). La sección siguiente cuenta cómo sería.
- **Locks, colas, CRDT o transacciones:** se nombran en «Para pegar» como lo que hace falta cuando esto no basta. No se
  construyen.
- **Edición colaborativa en vivo entre visitantes:** cada visitante ve su propia corrida.
- **`PATCH`, `DELETE` ni `POST`:** reemplazar la tarjeta entera es lo que produce la actualización perdida, y eso es lo
  que se quiere mostrar.
- **Datos reales:** la app, las notas y los aportes son inventados.

## El mismo contrato en un servidor real

La API es un contrato HTTP: los mismos métodos, encabezados, códigos y cuerpos servirían en una ruta del servidor, y
las pruebas del contrato serían las mismas. Cambian dos cosas:
- **La atomicidad:** en el navegador es gratis, porque el motor procesa un pedido a la vez. En un servidor, comparar la
  versión y escribir debe ser una sola operación de la base: una actualización condicionada por la versión que no
  encuentra la fila si alguien escribió antes.
- **El reloj:** los tiempos de los agentes serían reales, así que la secuencia de conflictos dejaría de ser
  reproducible. Por eso la demo usa tiempo simulado.

## Costo y topes

- **Gasto de API:** cero. No hay modelos ni pedidos de red.
- **Topes:** no hacen falta. Corre en el navegador del visitante y no toca el servidor.

## Estación en la ruta de 10 minutos

- **Título:** «Tres agentes, una pizarra: el 409 a la vista».
- **Prueba:** 1, agentes que funcionan; también suma a la 3, código de calidad.
- **Minutos:** 2.
- **Pasos:**
  1. correr la pizarra sin versiones y contar las escrituras perdidas;
  2. cambiar a «Con versiones» con la misma semilla: cero perdidas y los 409 a la vista;
  3. pausar en un 409 y avanzar paso a paso: qué versión mandó el agente y cuál tenía la API, y si mezcló o cedió;
  4. copiar el bloque «Para pegar» y abrir el código.
- **Evidencia que se lleva al acta:** los contadores de los dos modos con la misma semilla, un 409 leído en la caja de
  cristal y el enlace al código.

## Supuestos

- El patrón se cuenta con palabras propias, como un patrón general de la industria (HTTP condicional).
- Un minuto alcanza si la corrida por defecto tiene unas 40 líneas y se reproduce a unos 4 pasos por segundo.
- El visitante no necesita guardar su corrida: la semilla basta para repetirla.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-5301 | ¿Id de la tarjeta y tema? | `A14`, en «Agentes y plugins»; la A13 queda para la fase B de la 051 |
| P-5302 | ¿409 o 412 para una versión vieja? | 409 con el estado actual, como pidió el autor. El 412 queda para crear con `If-None-Match: *` una tarjeta que existe y para `If-Match` sobre una que no existe. La spec dice que HTTP también admite 412 para el `If-Match` fallido |
| P-5303 | ¿Dos modos lado a lado o un interruptor? | Un interruptor para la corrida detallada, más una tabla con los contadores finales de los dos modos lado a lado. Dos pizarras no caben en el celular |
| P-5304 | ¿La API en un worker o en la memoria de la página? | En la memoria de la página: la corrida se calcula en milisegundos y un worker no aporta nada |
| P-5305 | ¿Qué escriben los agentes? | Las notas de la versión 2.4 de una app de tareas inventada, en cuatro tarjetas |
| P-5306 | ¿Semilla por defecto? | La primera semilla que, sin versiones, pierde al menos dos escrituras y, con versiones, tiene un 409 que se mezcla, uno que cede y un 412 |
| P-5307 | ¿Estación en la ruta? | Sí: prueba 1, también la 3, 2 minutos |
| P-5308 | ¿Velocidad de la reproducción? | Unos 4 pasos por segundo, con pausa y paso a paso |

## Cómo quedó (2 de diciembre de 2026)

Construida por la línea L12 en la rama `lane/053-pizarra`, desde la etiqueta `041-base-ola4b`, con las preguntas abiertas
en su valor por defecto. La Fase 0 va en dos commits `base(053):` aparte: la tarjeta y el namespace antes del código, y
el registro de la demo, su bloque sin JavaScript y su fragmento de código cuando existió el componente. Faltan la parte
del integrador (T5306) y la revisión del autor. Las rutas de cada pieza están en el [plan](./plan.md).

**La API.** Es una función pura: recibe el almacén, el pedido y el modo, y devuelve la respuesta y el almacén nuevo, sin
mutar el que recibe.
- Responde 200, 201, 400, 404, 405 (con `Allow`), 409, 412 y 428, con siete códigos de error estables y el mismo cuerpo
  para todos. Una prueba recorre cada uno con su cuerpo exacto y falla si un código de error queda sin probar.
- Las precondiciones se revisan antes del cuerpo, como en HTTP. Un `ETag` débil no coincide nunca.
- El cuerpo se valida con una función propia, sin `zod`, y una ruta como `/pizarra/tarjetas/constructor` no encuentra
  nada del prototipo.

**Los agentes y la corrida.**
- Cada agente es un generador que lee, piensa, escribe y, tras un 409 o un 412, toma el estado actual del cuerpo de la
  respuesta: esa es su nueva lectura, sin un `GET` más. Con eso mezcla y reintenta con `If-Match`, o cede.
- Un planificador de eventos con tiempo simulado intercala a los tres. Cada agente saca sus tiempos de su propia
  secuencia, así que los dos modos arrancan con el mismo calendario hasta el primer choque.
- La pérdida se mide sobre la pizarra en cada paso. Sin versiones, la API guarda una versión interna que no expone, solo
  para que el motor sepa qué borró cada escritura.

**La semilla por defecto es la 2** (P-5306), la primera que cuenta la historia completa:
- **Sin versiones:** 21 pasos y 13 escrituras confirmadas, de las que se pierden 3 sin un solo error. Las tres las borra
  el crítico: la prioridad del planificador en «Novedades», el borrador del redactor en «Correcciones» y el plan del
  planificador en «Resumen», que el crítico vuelve a crear a ciegas.
- **Con versiones:** 26 pasos, 12 escrituras confirmadas y cero perdidas.
  - El crítico choca al aprobar «Novedades» (409) y cede, porque el planificador había escrito después de su lectura.
    Por eso hay 12 escrituras y no 13.
  - Choca otra vez en «Correcciones» (409) y mezcla su observación.
  - Su creación de «Resumen» recibe un 412 y se mezcla.
- **En las semillas 1 a 200:** sin versiones se pierden entre 1 y 3 escrituras (2,55 en promedio), y la creación doble de
  «Resumen» se pierde siempre. Con versiones, cero pérdidas, entre 0 y 3 respuestas 409 y entre 1 y 4 reintentos. Una
  corrida tiene entre 21 y 29 pasos: a 4 pasos por segundo, entre 5 y 8 segundos. El supuesto de 40 líneas sobraba.

**La tarjeta.**
- Arriba, el interruptor de modo, la semilla, los controles y los cuatro contadores.
- Después, los agentes con lo último que hizo cada uno, la pizarra y la caja de cristal. Lado a lado desde 820 px de
  ancho; en el celular, en una columna.
- Al final, la frase del resultado, la tabla de los dos modos y el bloque «Para pegar», cerrado.

**Decisiones propias que la spec no fijaba.**
- El crítico puede dejar su observación en «Correcciones» antes de leer el borrador, si llega primero. El texto («falta
  decir desde qué versión pasaba») sirve para el plan y para el borrador.
- El verde de la marca no se usa como color de texto, porque no da contraste sobre el tema claro: lo hecho, la mezcla y
  el modo actual de la tabla se marcan con borde o subrayado verde. Lo perdido va en el color de peligro y además
  tachado y con texto.
- El bloque sin JavaScript reusa los estilos de la tarjeta, así que la página del AI Lab carga esa hoja aunque no se abra
  la demo. Son pocos KB; separarla en otra hoja queda para el pulido si el autor lo pide.
- La tarjeta dice «Unos 1 min de simulación», con la misma plantilla de la ficha que ya usan la A7, la A8, la A9 y la P1.

**Mini Cherced.** `tests/unit/agent` sigue en verde sin subir `KNOWLEDGE_MAX_CHARS`. El resumen de la A14 tiene 78
caracteres en ES y 79 en EN, y su línea suma 125 caracteres al mapa en ES y 134 en EN.
- **En ES**, la instrucción completa ya pasaba el tope por 246 caracteres y ahora lo pasa por 371: el recorte deja 7 de
  los 10 ejemplos, antes 8.
- **En EN**, cabía con 12 caracteres de sobra y ahora lo pasa por 122: el recorte deja 9 de los 10 ejemplos, antes 10.

**Revisión a mano.** Se hizo en `next dev --webpack` en el puerto 3153, sin llaves y con la base en memoria. Las
capturas son del celular de 390×844 en Chromium (ES y EN) y WebKit (ES): la tarjeta cerrada, abierta, los contadores y
la pizarra sin versiones al final, la caja de cristal en el primer 409, la pizarra con versiones, el final y el bloque
para pegar.
- La página no se desplaza a lo ancho, y ningún elemento de la tarjeta pasa del borde.
- La consola no muestra errores.
- No sale ningún pedido a otro origen.
- axe no encuentra violaciones serias ni críticas en la página entera ni en la A14 abierta, en tema claro y oscuro.
- El e2e de la línea pasa en escritorio, en 390×844 y sin JavaScript (11 pruebas). El del AI Lab pasa 15 de 16 contra
  `next dev`: la de accesibilidad de la página entera se pasa de su límite de 30 segundos en modo desarrollo, y el mismo
  axe, sin ese límite, da cero violaciones. Conviene repetirla contra el build de producción al integrar.

**Pendiente del integrador (T5306).**
- La estación en el registro de la ruta, desde `pizarraStation`.
- El texto de evidencia `route.evidence.pizarra-conflicts` en ES y EN, desde `PIZARRA_EVIDENCE_TEXT`.
- La etiqueta y la nota en el plan de la 041.
- La línea de la A14 en el README, si el README lista las tarjetas. No hay página nueva para el sitemap.

**Pendiente del autor.**
- Confirmar o cambiar P-5301 a P-5308. La que más pesa es P-5302: 409 para la versión vieja, como lo pidió, frente al
  412 que espera un cliente HTTP genérico.
- Cronometrar SC-5310 en su revisión: ver una escritura perdida y un 409 en un minuto o menos.
