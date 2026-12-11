# 041 — Paquete de aprobación

Para el autor, como entrevistador humano. Respondió en la pregunta 10 que se aprueba spec por spec. Nada se implementa
sin su visto bueno: una línea arranca solo cuando su spec dice «Aprobada» aquí y sus dependencias están integradas.

## Cómo se aprueba

Responde en el chat, por ejemplo:
- «apruebo 042, 044 y 045»;
- «043 con cambios: sin OpenAI por ahora»;
- «rechazo 049».

Yo marco tu decisión con la fecha y tus palabras en el registro del final.

## Qué se va a hacer

1. Una **ruta de 10 minutos** ordena lo que el sitio ya tiene en cuatro pruebas: agentes, negocio, código y entrega.
   El entrevistador sale con un acta.
2. Se suman tres capacidades:
   - un **MCP público** que el entrevistador conecta desde su propio cliente de IA;
   - un **tablero de ingeniería** con métricas reales;
   - **del pedido a la spec**, con revisores de otro proveedor y decisión humana.
3. **Tres proveedores** (Gemini, Claude y OpenAI) detrás de un puerto común, con una arena que los compara con las
   mismas evals y un techo de 25 USD al mes para toda la línea.
4. Cuatro **proyectos con caso de negocio**, todos con datos ficticios:
   - Cotejo, el revisor de specs;
   - una base de conocimiento honesta;
   - Despacho y Obra como productos;
   - un agente de pyme con aprobación humana.
5. Todo como **líneas en paralelo**, como máximo tres a la vez, que reportan a este chat. Un push a `dev` por ola.

## Lo que ya decidiste en la entrevista

Está en [entrevista.md](./entrevista.md):
- **Públicos:** AI Engineer remoto, senior full-stack con IA y consultoría. No Tech Lead ni arquitecto como cargo.
- **La prueba de los 10 minutos:** las cuatro.
- **Capacidades:** las cuatro. **Proyectos:** los cuatro.
- **Gasto:** meta de 10 USD y techo de 25 USD al mes.
- **Proveedores:** Gemini, Claude y OpenAI.
- **Proyecto de referencia:** solo aprender por ahora. El informe es privado y lo público, genérico.
- **Modo de trabajo:** líneas internas que reportan aquí y aprobación spec por spec.

## Suposiciones que tomé por ti

Son los valores por defecto que más cambian el resultado si no los compartes. El resto está en la tabla de preguntas
de cada spec.

| # | Suposición | Dónde | Si está mal |
|---|---|---|---|
| 1 | La ruta vive en `/ai-lab/ruta` y entra por un enlace de texto en la ventana «Para reclutadores», como el de los pitches. Esa sección está aprobada | 041 P-4102, 042 FR-4210 | Queda solo el acceso desde el AI Lab |
| 2 | Hay una pastilla pequeña «Volver a la ruta» en las páginas de las estaciones mientras la ruta está activa | 042 P-4204 | Se quita y la ruta sigue funcionando |
| 3 | El MCP público va sin token en v1: es de solo lectura sobre lo publicado, con límite por IP. Su núcleo es propio, sin el SDK oficial | 044 P-4401, P-4402 | Se suma un token o se cambia al SDK. La 048 y la 049 heredan la decisión |
| 4 | El tablero publica el gasto de IA del mes y suma el reporte de Vitest al `prebuild` | 045 P-4503, P-4504 | El gasto queda solo en el panel y las pruebas se cuentan de otra forma |
| 5 | La arena en vivo y la 046 piden cuenta para correr en vivo; sin cuenta se ven las corridas grabadas | 043 P-4305, 046 P-4602 | Más gasto sin cuenta, o menos demos en vivo |
| 6 | El techo mensual se lleva en una colección nueva `ai_budget` de la MongoDB que ya existe | 043 FR-4308 | Sin ella no hay techo total, solo topes por visitante |
| 7 | Dos dependencias nuevas: `@anthropic-ai/sdk` y `openai` | 043 plan | Se llama a sus API con `fetch`, como hoy con Gemini |
| 8 | Cada consola tiene un límite de 5 USD sin recarga automática | 043 P-4309 | Más margen o menos |
| 9 | Cotejo va en un repo público nuevo, `CHERCED-DEV/cotejo`, con licencia MIT | 047 P-4714, 041 P-4106 | Queda dentro del sitio, sin CLI ni Action |
| 10 | Los datos ficticios son inventados por mí y los revisas antes de publicarlos: Rodamundo (bicicletas eléctricas), la floristería Girasol de Papel en Armenia y los casos de Despacho y Obra | 048 P-4802, 049 P-4904, 050 P-5002 | Se cambian por los tuyos |
| 11 | Las horas ahorradas de Despacho y Obra se muestran como supuestos marcados si no tienes mediciones reales | 049 P-4902 | Se muestran tus cifras, con su fuente |
| 12 | Como máximo tres líneas en paralelo | 041 P-4103 | Más rápido y con más riesgo de que el límite semanal corte líneas |

## Spec por spec

Las cifras de costo son estimadas, en USD, con la TRM de 3.297. El techo de 25 USD al mes manda sobre la suma de los
peores casos.

### 042 — Ruta de 10 minutos · ola 1 · L1

- **Qué hace:** cuatro estaciones en 10 minutos sobre lo que ya existe, un «Rómpelo» con la batería de red team y un
  acta en Markdown. Produce el contrato de estaciones.
- **Depende de:** 029–035 y 038, todas construidas.
- **Costo:** la ruta no gasta. Lo que abre cuesta unos 0,12 USD por entrevistador; 50 rutas al mes son unos 6 USD.
- **Llaves nuevas:** ninguna.
- **Tamaño:** 14 FR, 5 SC, 6 preguntas y 34 tareas.
- **Riesgo principal:** tocar la ventana «Para reclutadores» (suposiciones 1 y 2).
- **Necesita de ti:**
  - dos personas para cronometrar la ruta (SC-4201);
  - permiso para grabar una traza real de respaldo, unos 0,10 USD (P-4206).
- **Decisión:** ☑ Aprobada el 26 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde

### 044 — MCP público del portafolio · ola 1 · L2

- **Qué hace:** un MCP remoto de solo lectura en `/api/mcp`, sobre casos, decisiones, evidencia, carrera, posts y la
  ruta. Incluye un encaje con vacante sin gastar modelo (el simulador de la 029) y una página `/mcp` con
  instrucciones y el catálogo en vivo. Produce el núcleo MCP para la 048 y la 049.
- **Depende de:** el índice público y la 029.
- **Costo:** cero en modelos. El tope global es de 3.000 llamadas al día.
- **Llaves nuevas:** ninguna.
- **Tamaño:** 12 FR, 5 SC, 6 preguntas y 38 tareas.
- **Riesgo principal:** el abuso de un endpoint público. Se mitiga con solo lectura, límites, cero datos personales y
  pruebas de que no filtra nada privado.
- **Necesita de ti:** decidir la suposición 3.
- **Decisión:** ☑ Aprobada el 26 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde

### 045 — Tablero de ingeniería vivo · ola 1 · L3

- **Qué hace:** `/ingenieria` con métricas reales:
  - pruebas;
  - specs ligadas a commits;
  - despliegues;
  - presupuestos de rendimiento y accesibilidad;
  - evals;
  - gasto de IA del mes.

  La historia de git la toma un script local en cada ola.
- **Depende de:** 032 y 038. El gasto del mes por proveedor llega con la 043; hasta entonces usa `lib/ai/spend.ts`.
- **Costo:** cero.
- **Llaves nuevas:** ninguna.
- **Tamaño:** 12 FR, 5 SC, 6 preguntas y 41 tareas.
- **Riesgo principal:** mostrar números que no existen todavía. Por ejemplo, las evals de la 032 no tienen ninguna
  corrida publicada (`runs: []`). La spec lo dice en pantalla y no inventa porcentajes.
- **Necesita de ti:** decidir la suposición 4 y P-4502 (si el tablero reemplaza la estación núcleo «de spec a
  commit»).
- **Decisión:** ☑ Aprobada el 26 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde

### 043 — Tres proveedores y arena · ola 2 · L4

- **Qué hace:**
  - un puerto común con enrutamiento por costo, fallback, herramientas normalizadas y el techo mensual con aviso a
    10 USD y corte a 25 USD;
  - la arena (A10), que compara a los tres con las mismas evals y un juez de otro proveedor.

  Es la base de la 046 y de la ola 3.
- **Depende de:** 032 y 038.
- **Costo:**
  - unos 0,013 USD por comparación en vivo con Gemini y Claude, más OpenAI;
  - tope de 0,05 USD por comparación;
  - la corrida pregenerada, unos 0,16 USD más OpenAI.
- **Llaves nuevas:** `ANTHROPIC_API_KEY` y `OPENAI_API_KEY`. Las creas tú, con límite en cada consola.
- **Tamaño:** 19 FR, 9 SC, 9 preguntas y 53 tareas. Es la más grande.
- **Riesgo principal:** que los precios y los modelos cambien. Los de Claude son la referencia del 3 de noviembre de
  2026 y los de OpenAI quedan por elegir; se confirman el día de implementar.
- **Necesita de ti:**
  - las dos llaves y la colección `ai_budget` en Atlas;
  - aprobar la tabla de modelos por tarea (P-4301);
  - el aviso por el buzón (P-4304);
  - permiso para `arena:run`.
- **Decisión:** ☑ Aprobada el 27 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde

### 047 — Cotejo, revisor de specs · ola 2 · L6

- **Qué hace:** convierte en producto la propuesta de la 014:
  - un núcleo determinista y puro;
  - CLI, GitHub Action con SARIF, skill de Claude Code y MCP;
  - una demo en el AI Lab (A11), con modelos pesados solo si das consentimiento.

  Su núcleo lo consume la 046.
- **Depende de:** la 014.
- **Costo:** cero de API. Las descargas son opcionales: 118, 339 u 87 MB.
- **Llaves nuevas:** ninguna.
- **Tamaño:** 20 FR, 6 SC, 14 preguntas y 46 tareas. Es la que más preguntas abiertas tiene, porque recoge las 9 de
  la 014.
- **Riesgo principal:** el corpus sintético infla la precisión. Por eso pide un corpus difícil escrito por personas.
- **Necesita de ti:**
  - tu visto bueno explícito para crear el repo público (P-4714);
  - si se publica en npm (P-4710);
  - unos 60 pares de requisitos para el corpus difícil (P-4705).
- **Decisión:** ☑ Aprobada el 27 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde. El repo se
  construye en local y sin remoto hasta tu visto bueno para hacerlo público (P-4714).
- **P-4714:** ☑ visto bueno el 27 de noviembre. `CHERCED-DEV/cotejo` se crea público cuando el núcleo esté listo y
  revisado, con su código y el release que consume el sitio. npm sigue fuera (P-4710).

### 046 — Del pedido a la spec con gates · ola 2 · L5

- **Qué hace:** el entrevistador escribe un pedido y ve el recorrido completo:
  1. una spec breve;
  2. los chequeos deterministas de Cotejo;
  3. los revisores con rúbrica, de un proveedor distinto al redactor;
  4. la verificación de los hallazgos dudosos;
  5. una recomendación, nunca una aprobación automática;
  6. su decisión.

  Tiene un máximo de dos rondas y una regla de parada propia (A12).
- **Depende de:** el puerto de la 043 y el núcleo de la 047.
- **Costo:** de 0,02 a 0,04 USD por corrida, con tope de 0,05 USD. La batería de evals cuesta unos 0,40 USD.
- **Llaves nuevas:** ninguna más.
- **Tamaño:** 19 FR, 7 SC, 7 preguntas y 42 tareas.
- **Riesgo principal:** parecerse demasiado al proyecto de referencia. El diseño, el vocabulario y la regla de parada
  son propios y se basan en patrones generales de la industria (FR-4107).
- **Necesita de ti:**
  - permiso para `evals:gates` y para grabar tres corridas reales;
  - P-4605 (cómo suma su resultado al acta de la ruta).
- **Decisión:** ☑ Aprobada el 27 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde. Arranca cuando
  estén integrados el puerto de la 043 y el núcleo de Cotejo.

### 048 — Base de conocimiento honesta · ola 3 · L7

- **Qué hace:** el MCP `/api/mcp/empresa` y un agente (K1) sobre los documentos de Rodamundo, una empresa ficticia de
  bicicletas eléctricas. Cada respuesta trae su fuente, su nivel de confianza con la causa y lo que no encontró.
- **Depende de:** 043 y 044.
- **Costo:** unos 0,004 USD por pregunta; el MCP no gasta. Unos 0,40 USD en un mes típico.
- **Llaves nuevas:** ninguna más.
- **Tamaño:** 16 FR, 6 SC, 6 preguntas y 40 tareas.
- **Riesgo principal:** inyección de instrucciones dentro de los documentos. La batería de evals lo cubre.
- **Necesita de ti:** revisar el corpus ficticio antes de publicarlo (P-4802).
- **Decisión:** ☑ Aprobada el 28 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde

### 049 — Plugins por profesión · ola 3 · L8

- **Qué hace:** Despacho y Obra como productos (O1): agente, un MCP por profesión, evals y horas ahorradas por caso.
  Reusa sin cambios las vitrinas y el cálculo que ya existen. Despacho no responde derecho de memoria.
- **Depende de:** 043 y 044.
- **Costo:** unos 0,008 USD por pregunta en Despacho y 0,003 USD por entrada en Obra. Unos 0,35 USD en un mes típico.
- **Llaves nuevas:** ninguna más.
- **Tamaño:** 17 FR, 6 SC, 6 preguntas y 43 tareas.
- **Riesgo principal:** que se cuele material real de tus clientes o precios reales de proveedores. Todo es
  inventado y lo revisas tú.
- **Necesita de ti:**
  - las horas medidas, si las tienes (P-4902);
  - revisar los casos (P-4904);
  - no enlazar el repo del espacio legal hasta cerrar P-420 (P-4903).
- **Decisión:** ☑ Aprobada el 28 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde

### 050 — Agente de operaciones pyme · ola 3 · L9

- **Qué hace:** un agente (B1) que atiende por la floristería ficticia Girasol de Papel, de Armenia:
  - responde, cotiza con su catálogo, agenda y prepara pedidos;
  - toda acción espera tu aprobación en el papel del dueño;
  - trae un tablero del dueño y evals de red team.

  WhatsApp real queda como visión.
- **Depende de:** la 043.
- **Costo:** unos 0,025 USD por conversación. Unos 0,50 USD en un mes típico.
- **Llaves nuevas:** ninguna más.
- **Tamaño:** 16 FR, 7 SC, 6 preguntas y 41 tareas.
- **Riesgo principal:** que un cliente le saque al agente un descuento o los datos de otro cliente. Lo cubren las
  guardas en el servidor y el red team.
- **Necesita de ti:** revisar el catálogo, las reglas y la agenda ficticias (P-5002).
- **Decisión:** ☑ Aprobada el 28 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde

### 051 — Forja, de la spec de una prueba técnica a una solución probada · ola 2 · L10

Sumada el 26 de noviembre de 2026, después de integrar la ola 1, a pedido tuyo: «conecte este MCP a su máquina y
corra tal skill con tal capacidad y que la prueba técnica pueda resolverse de una».

- **Qué hace:** un arnés de agentes para pruebas técnicas:
  - `/forja reto.md --stack angular --minutos 45` lee la prueba y la normaliza en requisitos con id, planifica con
    decisiones escritas, construye con pruebas primero, verifica con una matriz requisito → prueba, pasa por un
    revisor que no escribió el código y deja `ENTREGA.md`;
  - plugin de Claude Code con comando, skills, subagentes, hooks y packs de Angular, .NET, Next.js y NestJS;
  - MCP del kit y prompt `solve_technical_test` para otros clientes;
  - evals con cinco encargos de muestra y una suite de aceptación que Forja no ve.

  Se usa a la vista y con permiso del entrevistador. El encargo y el código no salen de la máquina.
- **Depende de:** la 044 (ya integrada) y, si ya está, el núcleo de la 047.
- **Costo:** cero en el sitio, porque razona el modelo del cliente de quien la corre. Las corridas de evals usan tu
  Claude Code en local y solo corren con tu permiso.
- **Llaves nuevas:** ninguna.
- **Tamaño:** 16 FR, 7 SC, 8 preguntas y 42 tareas.
- **Riesgo principal:** que se parezca al proyecto de referencia o que se perciba como hacer trampa. Lo cubren el
  diseño propio (FR-5116), la regla de transparencia (FR-5101) y la publicación en dos tiempos (FR-5115): hasta
  cerrar P-4105, el repo es privado y Forja corre solo en tu máquina.
- **Necesita de ti:**
  - el nombre (P-5101, por defecto «Forja»);
  - crear el repo privado `CHERCED-DEV/forja` (P-5102), aunque la línea puede empezar en local;
  - autorizar las corridas reales de evals (P-5105);
  - cerrar P-4105 antes de la fase B.
- **Decisión:** ☑ Aprobada el 26 de noviembre de 2026 · ☐ Con cambios · ☐ Rechazada · ☐ Más tarde

### Ola 4, crecimiento de producto · 29 de noviembre de 2026

El 29 de noviembre pediste seguir creciendo el producto con autonomía y dejar las decisiones para tu revisión de la
tarde-noche. Por eso estas specs arrancan **en provisional**:
- cada una nace y se construye con sus preguntas abiertas en su valor por defecto;
- tú la confirmas, la cambias o la tumbas al revisar.

Lo que nace del proyecto de referencia sigue la regla de la sección 14 del informe privado: patrones generales,
diseño y palabras propias, y nada específico de ese proyecto en un repo público hasta cerrar P-4105.

| Spec | Qué hace | Línea | Estado |
|---|---|---|---|
| 052 | «Así se construye»: tu método spec-driven explicado en una página pública, con datos reales del repo y Cotejo corriendo sobre tus propias specs | L11 | ☑ Aprobada el 10 de diciembre |
| 053 | Pizarra multiagente: tres agentes escriben en un tablero compartido con concurrencia optimista; el 409 y la pérdida de escrituras se ven, en el navegador y sin gasto | L12 | ☑ Aprobada el 10 de diciembre |
| 054 | Visor seguro del HTML que genera la IA, dentro de la A8: iframe aislado, sin scripts y con su caja de cristal | L14 | ☑ Aprobada el 10 de diciembre |
| 055 | Cotejo 0.3.0: reglas de oficio para specs (detalle de implementación que va en el plan, «No incluye» obligatorio y criterios atómicos) | L13 | ☑ Aprobada el 10 de diciembre |
| 056 | Guardarraíles de costo de LLM: una GitHub Action propia, con CLI y núcleo puro, que dice si un PR sube el costo de las llamadas a LLM por encima del presupuesto del repo; repo nuevo, local hasta tu sí para hacerlo público (P-5601) | L15 | ☑ Aprobada el 10 de diciembre |
| 057 | Escalera de costo para Despacho, dentro de la O1: reglas, búsqueda, modelo barato con citas verificadas, modelo fuerte solo si hace falta y falla cerrada con evidencia negativa | L16 | ☑ Aprobada el 10 de diciembre |
| 058 | El buscador y Mini Cherced al día: el índice del sitio aprende las 25 tarjetas y las páginas nuevas, y el mapa de Mini Cherced se aligera para caber en su tope con sus 10 ejemplos | L17 | ☑ Aprobada el 10 de diciembre |
| 059 | El AI Lab rápido con 25 tarjetas: medir contra producción, mejorar sin cambio visual y volver a medir | L18 | ☑ Aprobada el 10 de diciembre |

### Enmienda de la constitución 3.0.0 → 3.1.0

- **Qué cambia:**
  - el techo mensual total de IA en el principio VIII;
  - el tratamiento del material de terceros o corporativo en las restricciones técnicas.

  Detalle en [enmienda-constitucion.md](./enmienda-constitucion.md).
- **No bloquea la ola 1.**
- **Decisión:** ☑ Aprobada el 10 de diciembre de 2026 y aplicada: la constitución pasa a la 3.1.0 · ☐ Con cambios ·
  ☐ Rechazada · ☐ Más tarde

## Orden recomendado para aprobar

1. **042, 044 y 045.** No piden llaves y casi no gastan. Pueden arrancar apenas las apruebes.
2. **043, 047 y 051.** La 043 necesita tus llaves para usar Claude y OpenAI de verdad, pero se construye con
   simulador. La 047 no gasta nada, y la 051 tampoco: su fase A vive en un repo aparte y toma el núcleo de la 047
   cuando salga.
3. **046,** cuando la 043 y el núcleo de la 047 estén integrados.
4. **048, 049 y 050,** sobre la 043 y la 044.

## Riesgos que aceptas al aprobar

El detalle está en [plan.md](./plan.md). Los cinco que más pesan:
- **Alcance:** son diez specs y más de 410 tareas. La aprobación spec por spec y las olas lo contienen.
- **Límite semanal:** puede cortar líneas a la mitad. Por eso van tres a la vez como máximo, con commit por fase.
- **Gasto:** es real, pero tiene techo. Ninguna corrida que gaste se hace sin tu permiso.
- **Secciones aprobadas:** las entradas a la ruta tocan la ventana «Para reclutadores» y el AI Lab, solo con un
  enlace de texto cada una.
- **Material de terceros:** nada del proyecto de referencia entra al repo. Una lista privada de nombres revisa cada
  diff.

## Lo que necesita de ti

Desde el 10 de diciembre, lo que solo puedes hacer tú está paso a paso en [pasos-del-autor.md](./pasos-del-autor.md).

- [x] Decidir cada spec y la enmienda (arriba). Hecho el 10 de diciembre: todas aprobadas y la constitución en 3.1.0.
- [ ] Consultar con el arquitecto si las ideas generales se pueden usar en proyectos públicos y con qué crédito
  (P-4105).
- [ ] Ola 2 (el 10 de diciembre aprobaste la tabla de modelos y quedaste en crear las dos llaves):
  - crear `ANTHROPIC_API_KEY` y `OPENAI_API_KEY` con límite en cada consola, siguiendo `configurar-claude.md` y
    `configurar-openai.md` de la 043 (5 USD de prepago y sin recarga automática);
  - crear la colección `ai_budget` en Atlas. No hace falta a mano: el sitio la crea con su índice TTL en el primer
    gasto. Se comprueba en el panel de gasto después de la primera llamada;
  - ☑ aprobado el 10 de diciembre: los modelos que propone la 043 (P-4301), con precios en USD por millón de tokens, entrada y salida,
    consultados el 27 de noviembre:
    - OpenAI: `gpt-6-luna` (0,10 / 0,50) para `cheap`, `gpt-6.2-sol` (2 / 10) para `balanced` y `gpt-6.2-astra`
      (8 / 40) para `strong`;
    - el `strong` de Gemini: `gemini-4-argon`, a 2 / 10 hasta el 30 de noviembre y a 4 / 20 desde el 1 de diciembre;
  - decidir el tope de la 046 con los tres proveedores: con 0,05 USD por corrida, para después de la ronda 1. Se puede
    subir el tope o aceptar que pare ahí;
  - Cotejo (047): probar las capas semánticas con los modelos reales (solo se probaron con dobles), confirmar el INP
    y los fps en un celular real sobre la vista previa, y cronometrarte con y sin Cotejo (T4739).
- [x] Dar el visto bueno para crear el repo público de Cotejo. Dado el 27 de noviembre.
- [ ] Forja (051): ~~crear el repo privado `CHERCED-DEV/forja`~~ (creado el 10 de diciembre por la integradora, con tus
  30 commits), probarlo en una sesión tuya con pantalla compartida
  y, después de P-4105, hacer público el repo. Ya elegiste la corrida grabada (`cruzado-turnos`) y que los requisitos
  verificados por comando cuenten como cubiertos.
- [x] Forja, fase C (la firma CHERCED): aprobada el 27 de noviembre con los valores por defecto.
- [x] Forja, fase C: autorizar las tres corridas de front con la firma (P-5105). Autorizadas y corridas el 27 de
  noviembre.
- [x] Forja, fase C: decidir SC-5110. La firma subió la fase construir 3,07 minutos de media y el criterio pide 3 o
  menos; casi todo es variación entre corridas. Dado por cumplido el 27 de noviembre.
- [ ] Revisar los datos ficticios de la 048, la 049 y la 050 antes de publicarlos. Ya están en producción desde el 9
  de diciembre; el 10 dijiste que los revisas tú, con el resumen de [datos-ficticios.md](./datos-ficticios.md).
- [x] Decidir la actualización de seguridad de Next. El sitio usaba 16.4.3 y `npm audit` le marcaba siete avisos
  moderados (de 16.0.0 a 16.4.4). Los corrige 16.4.6, del 9 de noviembre, que no cambia de versión mayor y también
  trae `eslint-config-next` 16.4.6. Revisado el 27 de noviembre contra el código:
  - **No aplican cinco:** tres piden `'use cache'` y el sitio solo usa `unstable_cache`; otro pide Cache Components,
    que no está encendido; y el de respuestas reenviadas es para sitios propios, no para Vercel.
  - **Aplican poco dos:** el salto del rechazo de SVG en la optimización de imágenes (las SVG ya van con `unoptimized`
    y solo se sirven imágenes locales de `/assets` y `/capsule`) y el de cookies HttpOnly en rutas Edge (no hay rutas
    Edge declaradas).
  - **Hecho el 27 de noviembre:** `next`, `@next/mdx` y `eslint-config-next` en 16.4.6, en un cambio aparte. Los
    avisos de `next` desaparecen. `npm audit` sigue marcando siete moderados de otra cadena que ya estaba antes:
    `minimatch` dentro de `typescript-eslint`, que solo corre en el lint y no llega al sitio.
- [ ] Conseguir dos personas que cronometren la ruta.
- [x] Ola 4, en provisional y ya en `dev` desde el 2 de diciembre: confirmar, cambiar o tumbar cada spec. Confirmadas el
  10 de diciembre con sus valores por defecto; P-5203 se queda como está.
  - **052, «Así se construye»:** P-5201 a P-5208. La que más pesa es P-5203: la página publica tus palabras del
    registro de decisiones, salvo las filas que mencionan el proyecto de referencia. También medir SC-5206: una
    persona que no conoce el sitio explica el flujo en cinco minutos o menos.
  - **053, pizarra multiagente (A14):** P-5301 a P-5308. La que más pesa es P-5302: 409 para la versión vieja,
    frente al 412 que espera un cliente HTTP genérico. Y cronometrar SC-5310.
  - **054, visor seguro (dentro de la A8):** P-5401 a P-5408. Las que más pesan son:
    - P-5403: los enlaces se ven pero no navegan;
    - P-5405: no hay modo «sin saneador» en pantalla;
    - P-5402: el tope de 50 KB para pegar.

    Además, decidir si los iframes reciben el foco con Tab.
  - **055, Cotejo 0.3.0:** P-5501 a P-5507. Las que más pesan son P-5502 (saltar «Cómo quedó») y P-5503 (un escenario
    con dos resultados cuenta como compuesto). Además:
    - decidir si las 24 specs viejas sin «No incluye» lo suman o entran en una línea base;
    - repetir el bench en una máquina quieta.
  - **La O1 sin JavaScript:** queda a dos columnas en escritorio. Es una línea de CSS; se quita si no te gusta.
  - **Mini Cherced:** con 25 tarjetas, su instrucción pasaba el tope. La 058 lo resolvió sin subirlo (ver la ola 6).
- [x] Ola 5, en provisional, confirmar, cambiar o tumbar cada spec. Confirmadas el 10 de diciembre con sus valores por
  defecto. P-5601: sí al repo público de `costo-llm`.
  - **056, guardarraíles de costo de LLM:** el repo `costo-llm` está en local, sin remoto.
    - P-5601: el sí para crear el repo público y su release.
    - P-5602: el workflow en el sitio, después del release.
    - P-5605: con qué volumen se calcula el presupuesto del sitio. Con todos los topes diarios llenos, el sitio daría
      unos 585 USD al mes, unas 23 veces el techo de 25 USD; hoy lo frena el libro mensual de la 043.
    - P-5613: si se queda el techo diario de 25 USD.
    - Repetir el tiempo de la CLI (SC-5607) en una máquina quieta.
  - **057, escalera de costo para Despacho:** cuesta un 60 % menos que ir directo al modelo fuerte (simulado).
    - P-5703: el tope por pregunta queda en 0,06 USD, no en 0,05, para que quepa el modelo fuerte de Claude. El peor
      mes sube de 15 a 18 USD.
    - P-5706: las piezas que se contradicen van al modelo fuerte. Por eso un caso de 4 preguntas sube de 0,03 a
      0,05 USD.
    - P-5701: una pregunta de derecho que las reglas no detectan recibe «no está en el material».
    - Con solo la llave de Gemini, el peldaño fuerte llama a `gemini-4-argon`, que sigue esperando tu aprobación
      (P-4301).
- [x] Ola 6, en provisional, confirmar, cambiar o tumbar cada spec. Confirmadas el 10 de diciembre con sus valores por
  defecto, salvo P-5804: las tarjetas y las páginas nuevas sí cuentan como evidencia en la A6.
  - **058, el buscador y Mini Cherced al día:** el índice pasa de 99 a 130 documentos por idioma, y a Mini Cherced le
    caben sus 10 ejemplos en ES y EN con el tope de 36.000 caracteres. En el peor visitante (tú), le sobra lugar para
    unas 11 tarjetas más.
    - P-5804, la que más pesa: las tarjetas y las páginas nuevas no cuentan como evidencia en «¿Encajo en tu vacante?»
      (A6). Si dices que sí, su catálogo crece un 48 % (de unos 28.000 a unos 41.400 caracteres) y su costo con él.
    - P-5801: en la paleta, las tarjetas caen en «Proyectos». En «Páginas», el «Simulador de sagas» le ganaba a la
      habilidad y al caso al buscar «saga».
    - P-5802: la paleta vacía sigue igual; las tarjetas y las páginas nuevas aparecen al escribir.
    - P-5806: el margen se cuenta con la línea de tarjeta más larga.
  - **059, el AI Lab rápido:** en el celular (CPU 4×), la CPU por cuadro en reposo baja un 34 %, el TBT de 1.182 a
    566 ms, el INP al abrir R1 un 20 % y la página baja 31 KB menos de JavaScript comprimido. Las capturas sin
    JavaScript y de escritorio son idénticas.
    - P-5907, la que más pesa: en WebKit, el anclaje del scroll corrige la flotación de las tarjetas: 1 px como mucho
      al hacer scroll y hasta 4 px en saltos grandes. Ya pasaba antes, ahora más seguido. Se deja porque el anclaje
      sostiene la vista cuando una tarjeta lejana cambia de alto.
    - P-5901: el pintado diferido es solo para una columna; en escritorio rompe el subgrid de las tarjetas.
    - Abrir el AI Lab en tu iPhone y en un Android de gama media: todo se midió en la laptop, sin GPU.
  - **Para las próximas líneas:** dos reglas viejas de estilos (la del inicio panel a panel de la 013 y la del
    reproductor de la 005) no compilaban en `next dev --webpack`, que es el modo que usan las líneas porque Turbopack
    no encuentra `next` a través del junction. Arreglado el 9 de diciembre sin mover el diseño: cada regla se ancla en
    una clase de su módulo, con la misma especificidad y las mismas declaraciones. Ahora `/es`, «Sobre mí» y los
    posts compilan en webpack. El build de producción sigue igual, y las pruebas del inicio y del lector pasan.
- [x] Cierre del 9 de diciembre (sin ola nueva):
  - **Arreglado:** la prueba de teclado de la A6 fallaba 3 de cada 16 veces. No era la prueba: la A6 y la P1
    enfocaban el resultado un cuadro después de pedirlo, y a veces React aún no lo había pintado. Ahora lo enfocan
    cuando ya está en pantalla; pasaron 32 de 32.
  - **Medido en la vista previa de `dev`:** el MCP del portafolio responde `tools/call` con p95 de 178 ms (SC-4404
    pide menos de 300). Se tomó el historial del tablero, que no se tomaba desde la ola 1. Hay capturas en WebKit a
    390×844 de la ruta, la ventana de reclutadores, el AI Lab, `/mcp` y el tablero: sin desbordes. El WebKit de
    Windows dibuja los títulos sin negrita; míralo en tu iPhone.
  - **Decidido en provisional:** la estación de la ruta de la 057 no cambia (P-5708).
  - **Los `tasks.md` de la 042 a la 057** quedaron al día. Abiertas solo quedan las tuyas:
    - conectar el MCP con Claude Code, el conector de Claude y el Inspector (SC-4401);
    - cronometrar la ruta y Cotejo;
    - el conteo a mano del tablero;
    - las corridas que gastan;
    - el PR de prueba en el repo público de Cotejo (T4724), que necesita tu sí porque es público;
    - el bench de Cotejo en una máquina quieta.
- [x] Autorizar, cuando quieras, las corridas que gastan. Autorizadas todas el 10 de diciembre. `arena:run` y
  `evals:gates` esperan a las llaves de Claude y OpenAI. Lo que se corrió ese día costó unos 0,46 USD en Gemini:
  - **Obra:** 42 de 42, publicada.
  - **Despacho:** 31 de 40, sin publicar. Tiene 3 fallas que FR-4914 no deja pasar; los arreglos están en las tareas
    de la 049.
  - **Pyme:** se cortó en el caso 9. Repetirla espera tu sí; los detalles están en las tareas de la 050.
  - **Traza de respaldo:** todavía no se graba. Necesita una sesión de Mini Cherced en vivo, con el sitio levantado y la
    máquina libre.

  Las corridas que se autorizaron:
  - la traza de respaldo, unos 0,10 USD;
  - `arena:run`, unos 0,16 USD más OpenAI;
  - `evals:gates`, unos 0,80 USD: la batería cuesta unos 0,60 (el plan calculaba 0,40) y las seis corridas grabadas,
    unos 0,20.

## Registro de decisiones

| Fecha | Spec | Decisión | Palabras del autor |
|---|---|---|---|
| 26 de noviembre de 2026 | 042, 044 y 045 | Aprobadas. Sus preguntas abiertas van con su valor por defecto | «Apruebo 042, 044 y 045» |
| 26 de noviembre de 2026 | 051 (nueva) | Pedida y entrevistada; queda para tu aprobación. La corren ambos; Claude Code más MCP; Angular, .NET, Next.js y NestJS; diseño propio, con P-4105 antes de publicar | «Eso del MCP está muy bacano, pero le falta» |
| 26 de noviembre de 2026 | 051 | Aprobada. Sus preguntas abiertas van con su valor por defecto; la fase B sigue esperando a P-4105 | «Apruebo la 051» |
| 27 de noviembre de 2026 | 051 | Corrida grabada: `cruzado-turnos` | «cruzado-turnos» |
| 27 de noviembre de 2026 | 051 | Los requisitos verificados por un comando que corrió Forja cuentan como cubiertos | «Sí, que cuenten» |
| 27 de noviembre de 2026 | 051, fase C | Aprobada con los valores por defecto de P-5109 a P-5112 | «Apruebo la fase C con los valores por defecto» |
| 27 de noviembre de 2026 | 051, fase C | Las tres corridas con la firma, autorizadas | «Sí, las tres» |
| 27 de noviembre de 2026 | 051, fase C | SC-5110 dado por cumplido (3,07 minutos de media contra 3, por variación entre corridas) | «Darlo por cumplido» |
| 27 de noviembre de 2026 | Next | Subir `next`, `@next/mdx` y `eslint-config-next` a 16.4.6 en un cambio aparte | «Sí, súbelo» |
| 27 de noviembre de 2026 | 043, 047 y 046 | Aprobadas, con sus preguntas abiertas en su valor por defecto. Siguen esperando lo que publica o gasta: las llaves, `ai_budget`, los modelos de OpenAI, el repo público de Cotejo, `arena:run` y `evals:gates`. La 048, la 049 y la 050 van después, en la ola 3 | «y sigue con las otras specs» |
| 27 de noviembre de 2026 | 047 | P-4714: crear el repo público `CHERCED-DEV/cotejo` cuando el núcleo esté listo | «Sí, créalo» |
| 28 de noviembre de 2026 | 048, 049 y 050 | Aprobadas, con sus preguntas abiertas en su valor por defecto. Siguen esperando al autor la revisión de los datos ficticios antes de publicar (P-4802, P-4904 y P-5002), las horas medidas de la 049 (P-4902) y no enlazar el repo del espacio legal hasta cerrar P-420 (P-4903) | «Sí, apruébalas» |
| 29 de noviembre de 2026 | 052, 053, 054 y 055 | Ola 4 de crecimiento en provisional, con sus valores por defecto; las decisiones esperan la revisión del autor. Nada específico del proyecto de referencia entra al repo público antes de P-4105 | «quiero que sigamos incrementando producto», «procede autónomamente» |
| 2 de diciembre de 2026 | 058 y 059 | Ola 6 en provisional: el buscador y Mini Cherced al día, y el AI Lab rápido con 25 tarjetas | «Arranca la ola 6» |
| 10 de diciembre de 2026 | Constitución | Enmienda 3.0.0 → 3.1.0 aprobada y aplicada | «Aprobarla» |
| 10 de diciembre de 2026 | 052 a 059 | Aprobadas con sus preguntas abiertas en su valor por defecto | «Confirmarlas todas» |
| 10 de diciembre de 2026 | 058 | P-5804 cambia: las tarjetas y las páginas nuevas cuentan como evidencia en la A6 | «Sí, que cuenten» |
| 10 de diciembre de 2026 | 052 | P-5203: el registro con tus palabras se queda en «Así se construye» | «Sí, como está» |
| 10 de diciembre de 2026 | 043 | Creas las llaves de Claude y OpenAI con 5 USD de prepago cada una | «Las dos, 5 USD c/u» |
| 10 de diciembre de 2026 | 043 | P-4301: tabla de modelos aprobada (`gemini-4-argon`, `gpt-6-luna`, `gpt-6.2-sol` y `gpt-6.2-astra`); los precios se confirman antes de usarlos | «Toda la tabla» |
| 10 de diciembre de 2026 | 042, 043, 046, 049 y 050 | Corridas que gastan autorizadas: traza de respaldo, `evals:professions`, `evals:pyme`, `evals:gates` y `arena:run` | «Evals de oficios y pyme, Traza de respaldo, evals:gates, arena:run» |
| 10 de diciembre de 2026 | 041 | P-4105 sigue abierta: consultas tú al arquitecto | «Aún no, lo consulto yo» |
| 10 de diciembre de 2026 | 048, 049 y 050 | Los datos ficticios los revisas tú; siguen visibles mientras tanto | «Los reviso yo» |
| 10 de diciembre de 2026 | 056 | P-5601: `costo-llm` se publica como repo público con su release | «Sí, público» |
| 10 de diciembre de 2026 | 047 | T4724: PR de prueba en el repo público de Cotejo, abierto como demo y sin fusionar | «Sí, ábrelo» |
| 10 de diciembre de 2026 | 044 | T4433: la integradora conecta Claude Code al MCP; tú conectas el de Claude.ai; el Inspector, después | «Yo Claude Code, tú Claude.ai» |
| 10 de diciembre de 2026 | 055 y 056 | Bench de Cotejo y tiempo de la CLI de `costo-llm` al final de la sesión, con la máquina quieta | «Al final de esta sesión» |
| 10 de diciembre de 2026 | 059 y 060 | Lista de 10 minutos para probar en tu iPhone y en un Android | «Arma una lista» |
| 10 de diciembre de 2026 | 051 | P-5102: la integradora crea el repo privado `CHERCED-DEV/forja` | «Sí, créalo privado» |
| 10 de diciembre de 2026 | 060 (nueva) | Línea exclusiva de responsive para formularios e inputs, sobre todo en el AI Lab | «crea una línea de trabajo exclusiva para la parte del responsive» |
| 11 de diciembre de 2026 | 043, 049 y 050 | Arreglar sin gastar: respaldo de Claude sin saldo, completado de Despacho, cotización sin tamaño y precios de Gemini fechados | «Sí, arréglalo» |
| 11 de diciembre de 2026 | 049 y 050 | Corridas reales de Despacho y Pyme (0,52 USD); las dos quedan en `corridas/` porque fallan casos que tumban el build | «Sí, córrelas» |
| 11 de diciembre de 2026 | 043 y 057 | P-4301 cambia: el fuerte de Gemini pasa de `gemini-4-argon` (404, Google ya no lo sirve a esta llave) a `gemini-4-carbon`, mismo precio; sin volver a correr Despacho por ahora | «Solo cámbialo» |
