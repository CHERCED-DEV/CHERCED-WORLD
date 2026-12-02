# 055 — Cotejo 0.3.0: reglas de oficio para specs

Pedido del autor, 29 de noviembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 4, línea L13). Para quien
escribe specs con agentes y para el líder técnico que las recibe. Depende de la
[047](../047-cotejo-revisor-de-specs/spec.md) (Cotejo 0.2.0).

Estado: provisional, 29 de noviembre de 2026. Se construye con las preguntas abiertas en su valor por defecto, y el
autor la confirma, la cambia o la tumba al revisarla ([aprobacion.md](../041-pruebame-en-vivo/aprobacion.md), ola 4).

## Qué hace

Cotejo suma tres reglas de oficio a su núcleo determinista. Son las tres reglas con las que se escriben las specs de
este portafolio, y ahora las revisa la herramienta en lugar de la memoria de quien escribe:
- **el detalle de implementación va en el plan:** una ruta de archivo con número de línea, una tabla de archivos o un
  comando de terminal dentro de la spec salen como nota;
- **«No incluye» es obligatorio y nunca va vacío,** en los perfiles cuya plantilla lo trae;
- **los criterios son atómicos:** un criterio que junta dos comprobaciones sale como nota, con la sugerencia de
  partirlo.

Las tres son datos, como las demás: viven en YAML con su severidad, su explicación y cómo refutarlas, en español y en
inglés. Salen en la versión 0.3.0 de los paquetes.

## Qué prueba en la entrevista

- **Prueba 3, código de calidad:** reglas como datos, con casos positivos y negativos en dos idiomas, y una medición
  del ruido sobre specs reales antes de publicarlas.
- **Prueba 4, entrega rápida con IA:** un agente que escribe una spec tiende a mezclar el qué con el cómo, a olvidar lo
  que no se hará y a juntar comprobaciones. Cotejo lo marca antes de estimar, sin gastar tokens.
- **Públicos:** el senior full-stack (reglas de equipo en CI) y el AI Engineer (guardas deterministas para lo que
  escribe un modelo).

## Caso de negocio

- **Problema:** las specs largas que escriben los agentes envejecen mal por tres razones repetidas:
  - traen rutas, tablas de archivos y comandos que cambian con el código, así que la spec se vuelve un plan viejo;
  - no dicen qué queda fuera, y el alcance crece en la conversación;
  - juntan dos comprobaciones en un criterio, y cuando falla nadie sabe cuál de las dos.
- **Para quién:** el equipo que usa Spec Kit o un formato propio con criterios y alcance, y la 046, que genera specs
  breves y las revisa con el núcleo.
- **Qué ahorra:** una revisión de forma que hoy hace una persona, línea por línea, al recibir la spec.
- **Cómo se mide:**
  - los hallazgos de cada regla nueva sobre todas las specs del portafolio;
  - cero hallazgos nuevos fuera de la verdad en la muestra de la A11;
  - las métricas del corpus sintético, iguales a las de la 0.2.0.

## Historias de usuario

### H1 — El detalle de implementación vuelve al plan (P1)

Una líder técnica recibe una spec escrita por un agente. Cotejo le marca, como notas, las rutas con número de línea,
la tabla de archivos y el bloque de shell que se colaron. Ella los mueve al plan antes de estimar.

**Por qué esta prioridad:** es la regla que más separa una spec de un plan, y la que más se rompe cuando escribe un
agente.

**Prueba independiente:** una spec de prueba con una ruta con línea, una tabla de archivos y un bloque de shell da tres
notas de la regla, cada una en su línea.

**Escenarios:**

1. **Dado** una spec con una ruta de archivo con número de línea, **cuando** corre Cotejo, **entonces** sale una nota
   en esa línea.
2. **Dado** una spec con una tabla cuya columna se llama «Archivo», **cuando** corre Cotejo, **entonces** sale una
   nota en el encabezado de la tabla.
3. **Dado** una spec con un bloque de código marcado como shell, **cuando** corre Cotejo, **entonces** sale una nota
   en la primera línea del bloque.
4. **Dado** un documento sin perfil reconocido, como un plan, **cuando** corre Cotejo, **entonces** la regla no da
   ninguna nota.

### H2 — «No incluye» nunca falta ni queda vacío (P1)

Un autor escribe una spec con el formato de la casa y olvida decir qué queda fuera, o deja la sección con un «Nada».
Cotejo le da una advertencia.

**Por qué esta prioridad:** lo que no se dice que queda fuera termina dentro. Es la regla más barata de cumplir.

**Prueba independiente:** una spec del perfil `cherced` sin la sección da una advertencia, y la misma spec con dos
puntos en «No incluye» no da ninguna.

**Escenarios:**

1. **Dado** una spec del perfil `cherced` sin «No incluye», **cuando** corre Cotejo, **entonces** sale una
   advertencia.
2. **Dado** un «No incluye» que solo dice «Nada», **cuando** corre Cotejo, **entonces** sale una advertencia.
3. **Dado** una spec breve con «No incluye» vacío, **cuando** corre Cotejo, **entonces** sale solo el error que ya
   existía.
4. **Dado** una spec de Spec Kit sin sección de alcance, **cuando** corre Cotejo, **entonces** la regla no dice nada.

### H3 — Un criterio, una comprobación (P2)

Un criterio de éxito pide «300 ms o menos en p95 y menos del 1 % de errores». Cotejo sugiere partirlo en dos, para
que una falla diga cuál de las dos metas no se cumplió.

**Por qué esta prioridad:** mejora la verificación, pero es la regla con más riesgo de ruido. Por eso sale como nota y
con cuidado.

**Prueba independiente:** un criterio con dos metas numéricas da una nota, y uno con una condición y una meta no da
ninguna.

**Escenarios:**

1. **Dado** un criterio de éxito con dos metas numéricas distintas, **cuando** corre Cotejo, **entonces** sale una
   nota que sugiere partirlo.
2. **Dado** un criterio de éxito con dos resultados unidos por «y», **cuando** corre Cotejo, **entonces** sale una
   nota que sugiere partirlo.
3. **Dado** un criterio con una carga y una meta («5 s o menos para 10.000 pedidos»), **cuando** corre Cotejo,
   **entonces** no sale ninguna nota.
4. **Dado** un escenario con dos acciones encadenadas («… y cuando …, entonces …»), **cuando** corre Cotejo,
   **entonces** sale una nota.
5. **Dado** un escenario con dos resultados de una misma acción, **cuando** corre Cotejo con los valores por
   defecto, **entonces** no sale ninguna nota.

### H4 — La 0.3.0 sin ruido nuevo (P2)

El integrador pasa el sitio a la 0.3.0. La A11 sigue mostrando la misma precisión sobre su muestra, y el reporte de la
línea le dice qué cambia en el sitio.

**Por qué esta prioridad:** una regla que ensucia la muestra de la demo cuesta más de lo que aporta.

**Prueba independiente:** el núcleo nuevo, en solo lectura, sobre la muestra de la A11 y sobre todas las specs del
portafolio, con los hallazgos contados por regla.

**Escenarios:**

1. **Dado** la muestra de la A11 en español, **cuando** corre el núcleo nuevo, **entonces** las reglas nuevas no dan
   hallazgos fuera de la verdad.
2. **Dado** el corpus sintético, **cuando** corre la medición, **entonces** las métricas por detector son las de la
   0.2.0.

## Casos límite

- **Rutas que no lo son:** una hora («10:30»), una razón («2:1») o una versión («v1.2») no son rutas con número de
  línea.
- **Enlaces a una línea de código:** un enlace a GitHub que termina en un ancla de línea sí cuenta.
- **Código que no es shell:** un bloque de JSON, de TypeScript o sin marca que no empieza con un comando no es
  detalle de terminal.
- **Secciones de cierre:** «Cómo quedó» es el acta de lo construido y nombra archivos y comandos a propósito (P-5502).
- **Sujeto compuesto:** «el texto y sus imágenes siguen en pantalla» es una comprobación, no dos.
- **Enumeración:** «aparece con su título, su resumen y su enlace» es una comprobación.
- **Rango:** «entre 2 y 5 s» es una meta.
- **Dos «No incluye»:** basta con que uno tenga contenido real.
- **«No incluye» que solo marca pendiente** («por definir»): ya lo marca la regla de marcadores pendientes, y no sale
  un segundo hallazgo.

## Requisitos

- **FR-5501** Regla `structure.implementation-detail`, con severidad `note`. Marca dentro de la spec:
  - una ruta de archivo con número de línea, también dentro de un enlace;
  - una tabla de archivos: su encabezado nombra una columna de archivos o rutas, o la mitad de sus filas o más
    empiezan con una ruta;
  - un bloque de código marcado como shell, o sin marca y que empieza con un comando;
  - un comando de terminal en código en línea.
- **FR-5502** La regla de FR-5501 solo corre con un perfil reconocido (`speckit`, `cherced` o `breve`) y salta las
  secciones de cierre que nombra su lista (P-5502).
- **FR-5503** Regla `structure.excludes-required`, con severidad `warning`, en los perfiles `cherced` y `breve`. Avisa
  cuando:
  - falta la sección de lo que no se incluye;
  - la sección está vacía;
  - la sección solo trae relleno («Nada», «Ninguno», «N/A» o su equivalente en inglés).
- **FR-5504** El perfil `speckit` no exige la sección, porque su plantilla no la trae (P-5504).
- **FR-5505** Ningún hecho sale dos veces:
  - en `breve`, la falta sigue saliendo como sección obligatoria y la sección vacía sigue saliendo como error;
  - en `cherced`, la sección sale de las recomendadas, porque la regla nueva la exige con más fuerza.
- **FR-5506** Regla `structure.compound-criterion`, con severidad `note`. Marca un criterio de aceptación o de éxito
  que junta dos comprobaciones:
  - dos metas numéricas distintas, cada una con su comparador («o menos», «al menos», «≤»…);
  - dos resultados con verbo propio unidos por «y» o «and».
- **FR-5507** En los escenarios Dado/cuando/entonces, la regla marca dos acciones encadenadas o dos metas. Dos
  resultados de una misma acción solo cuentan con el parámetro de la regla encendido (P-5503).
- **FR-5508** No cuentan como compuestos:
  - una carga o condición con una sola meta;
  - una enumeración de objetos;
  - un sujeto compuesto;
  - lo que va entre paréntesis o entre comillas.
- **FR-5509** Un criterio con subpuntos se revisa entero y da una sola nota.
- **FR-5510** Las tres reglas son datos:
  - su vocabulario (verbos de resultado, comparadores, determinantes, rellenos y nombres de columna) va en los
    diccionarios de español y de inglés;
  - sus parámetros (lenguajes de shell, comandos y secciones de cierre) van en la regla;
  - sus mensajes dicen por qué es un problema y cómo refutarlo, en los dos idiomas.
- **FR-5511** Las tres van en la familia «Estructura», así el sitio y la 046 no necesitan familias nuevas (P-5505).
- **FR-5512** Cada regla tiene casos positivos y negativos en español y en inglés.
- **FR-5513** Los paquetes y la versión del núcleo pasan a 0.3.0. El conjunto de reglas pasa a 1.1.0.
- **FR-5514** Los README en español y en inglés suman las reglas nuevas y la entrada 0.3.0 de «Cambios».
- **FR-5515** La medición del corpus sintético se repite con la versión nueva.
- **FR-5516** El reporte de la línea dice cuántos hallazgos da cada regla nueva sobre la muestra de la A11 y sobre las
  specs del portafolio.

## Entidades clave

- **Regla de oficio:** una regla del núcleo que revisa cómo está escrita la spec, no lo que pide.
- **Criterio:** un criterio de aceptación o de éxito, con ID o dentro de una sección de criterios, o un escenario
  Dado/cuando/entonces.
- **Meta numérica:** un número con un comparador al lado.
- **Sección de cierre:** la que cuenta lo construido después de construirlo, como «Cómo quedó».

## Criterios de éxito

- **SC-5501** Las métricas por detector del corpus sintético, en las tres semillas, son iguales a las de la 0.2.0.
- **SC-5502** La capa determinista sobre 10.000 líneas tarda 1 s o menos en frío, como pide SC-4707.
- **SC-5503** Sobre la muestra de la A11 en español, las reglas nuevas dan cero hallazgos fuera de la verdad.
- **SC-5504** Sobre la muestra de la A11 en inglés, las reglas nuevas dan cero hallazgos fuera de la verdad.
- **SC-5505** Ninguna de las dos reglas de nota salta en más del 80 % de las specs del portafolio.
- **SC-5506** La regla de «No incluye» no marca ninguna spec del portafolio cuya sección tiene contenido real.
- **SC-5507** Cada una de las tres reglas tiene al menos cuatro casos de prueba: positivo y negativo, en cada idioma.
- **SC-5508** La suite del repo de Cotejo pasa en verde con la versión nueva.

## No incluye

- Mover el detalle de implementación al plan o reescribir la spec: Cotejo marca y la persona decide.
- Marcar rutas de archivo sin número de línea, que en una spec son referencias normales.
- Juzgar si dos resultados son una sola conducta. Lo decide quien escribe, y lo acepta con la línea base.
- Marcar los escenarios con dos resultados de una misma acción con los valores por defecto (P-5503).
- Familias nuevas de hallazgos (P-5505).
- Cambiar la severidad del «No incluye» vacío en `breve`: sigue en error, porque la 046 bloquea con él.
- Semillas nuevas en el corpus sintético (P-5506).
- Pasar el sitio a la 0.3.0: lo hace el integrador con lo que deja anotado esta línea.
- El push, la etiqueta y el release del repo de Cotejo: los hace la sesión principal.
- Un modelo de lenguaje para decidir: las tres reglas son deterministas.

## Costo y topes

- **API de modelos:** 0 USD. Las reglas son deterministas y sus pruebas no llaman a ningún proveedor.
- **CI:** el mismo de la 047, en GitHub Actions.

## Estación en la ruta de 10 minutos

No cambia. La estación de la A11 sigue siendo la de la 047, y sus cifras no deben moverse (SC-5503 y SC-5504).

## Supuestos

- La plantilla de Spec Kit que usa este repo no trae una sección de alcance. Sí trae «Assumptions», que no es lo
  mismo.
- Las specs del portafolio escriben los escenarios con «Dado», «cuando» y «entonces» en negrita, y los criterios de
  éxito con ID `SC-`.
- La 046 descarta las notas y convierte las advertencias en hallazgos menores, así que solo la regla de «No incluye»
  puede cambiar lo que ve.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-5501 | ¿Severidades? | Las del pedido: `note` para el detalle de implementación y los criterios compuestos, `warning` para «No incluye» |
| P-5502 | ¿Se revisan las secciones de cierre? | No: «Cómo quedó» y sus equivalentes en inglés se saltan, porque son el acta de lo construido |
| P-5503 | ¿Dos resultados de una misma acción en un escenario cuentan como compuestos? | No, porque en BDD es una sola conducta con dos efectos. Un parámetro de la regla lo enciende |
| P-5504 | ¿El perfil `speckit` exige «No incluye»? | No, porque su plantilla no lo trae |
| P-5505 | ¿En qué familia van las reglas? | «Estructura», sin familias nuevas |
| P-5506 | ¿Se siembran las reglas nuevas en el corpus sintético? | No: el generador usa una sola secuencia aleatoria, y cualquier línea nueva cambia las huellas publicadas |
| P-5507 | ¿Versión del conjunto de reglas? | 1.1.0, porque suma reglas sin quitar ninguna |
