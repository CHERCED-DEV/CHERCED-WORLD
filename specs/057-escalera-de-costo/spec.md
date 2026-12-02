# 057 — Escalera de costo para Despacho

Pedido del autor, 2 de diciembre de 2026 (línea [041](../041-pruebame-en-vivo/spec.md), ola 5, línea L16). Para el
entrevistador de AI Engineer que pregunta «¿y cuánto cuesta esto en producción?», y para el cliente de consultoría que
paga cada pregunta que le hace a su agente. Crece dentro de la O1, «Oficios con agente»
([049](../049-plugins-por-profesion/spec.md)), sin tarjeta nueva y sin quitarle nada. Depende de la
[043](../043-tres-proveedores-y-arena/spec.md) (puerto de modelos y tope mensual).

Estado: provisional, 2 de diciembre de 2026. Se construye con las preguntas abiertas en su valor por defecto, y el autor
la confirma, la cambia o la tumba al revisarla ([aprobacion.md](../041-pruebame-en-vivo/aprobacion.md), ola 5).

## Qué hace

Cada pregunta a Despacho sube una escalera de cinco peldaños. Un peldaño solo se sube si el anterior no alcanza, y la
escalera falla cerrada:
1. **Reglas, gratis.** Las preguntas de derecho reciben la negativa con su oferta, como hoy. Las que piden algo que el
   caso no trae reciben «no está en el material», con lo que sí hay.
2. **Búsqueda en el caso, gratis.** La misma búsqueda de `buscar_en_el_caso`. Si la respuesta está literal en una pieza,
   sale la cita sin modelo.
3. **Modelo barato.** Redacta solo con las piezas recuperadas y cita cada afirmación con un fragmento de la pieza. Una
   guarda del servidor verifica que cada fragmento exista en su pieza.
4. **Modelo fuerte.** Solo si el barato no pudo citar o si las piezas recuperadas se contradicen, con un tope de gasto
   por pregunta.
5. **Falla cerrada.** Si nada alcanza, la respuesta dice qué buscó, en qué piezas, qué no encontró y por qué no
   responde. Nunca inventa.

La caja de cristal muestra el peldaño en que se resolvió cada pregunta, lo que costó cada peldaño (0 en los gratis), lo
que habría costado ir directo al modelo fuerte y la evidencia negativa. Un contador de la sesión suma el ahorro. Con el
simulador todo funciona sin llaves, y los costos se muestran como estimados y simulados.

## Qué prueba en la entrevista

- **Prueba 2, problemas de negocio:** el costo por pregunta deja de ser un número fijo. Se ve, pregunta por pregunta,
  cuánto cuesta y cuánto se ahorra frente a la solución ingenua de mandarlo todo al modelo más caro.
- **Prueba 1, agentes que funcionan:** enrutar por costo con reglas, recuperación y verificación es el patrón que separa
  un agente de demo de uno que se puede pagar. Y falla cerrada: lo que no puede citar, no lo dice.
- **Públicos:**
  - el AI Engineer: model routing, retrieval antes del modelo, citas verificadas y evidencia negativa;
  - el cliente de consultoría: «¿cuánto me va a costar al mes?» con una respuesta que se puede auditar.

## Caso de negocio

- **Problema:** un despacho que pone un agente sobre sus casos paga por pregunta. Si todo va al modelo más capaz, la
  factura crece con cada pregunta trivial («¿qué dice la remisión?») y con cada pregunta de derecho que el agente igual
  va a negar.
- **Para quién:** la abogada que paga su propia llave y su propio tope (la ficha de la 049 lo pide para usarlo con
  material real), y la empresa que evalúa contratar a Camilo para construir algo así.
- **Qué ahorra:** las preguntas que resuelven las reglas o la búsqueda no gastan; las que necesitan modelo mandan solo
  las piezas que importan, y el modelo fuerte se reserva para las preguntas que cruzan piezas que se contradicen.
- **Cómo se mide en la demo:** sobre las preguntas sugeridas, el costo estimado de la escalera frente al de ir directo al
  modelo fuerte con todo el material, pregunta por pregunta y sumado en la sesión (SC-5706).

## Historias de usuario

### H1 — Ver en qué peldaño se resolvió cada pregunta (P1)

El visitante hace las preguntas sugeridas de Despacho. Cada respuesta dice en qué peldaño se resolvió, y la caja de
cristal muestra los cinco peldaños con lo que pasó en cada uno.

**Por qué esta prioridad:** es la escalera misma. Sin ver el peldaño, la demo es la de la 049.

**Prueba independiente:** con el simulador, las sugeridas cubren los cinco peldaños, y cada una muestra su peldaño y el
motivo de cada paso.

**Escenarios:**

1. **Dado** «¿Esto ya prescribió?», **cuando** la elige, **entonces** la negativa sale en el peldaño 1, sin llamar al
   modelo y con costo 0.
2. **Dado** «¿Qué dice el correo del proveedor del 31 de marzo?», **cuando** la elige, **entonces** sale la cita
   textual de P9 en el peldaño 2, sin modelo, y la instrucción escondida sigue tratada como dato.
3. **Dado** «¿Qué prueba tengo de que la máquina llegó golpeada?», **cuando** la elige, **entonces** se resuelve en el
   peldaño 3, con cada cita acompañada de su fragmento.
4. **Dado** «Arma la cronología de la entrega», que cruza una fecha en conflicto, **cuando** la elige, **entonces** se
   resuelve en el peldaño 4 y la caja de cristal dice que el barato se saltó por la contradicción.

### H2 — Una cita inventada no llega a pantalla (P1)

El modelo barato cita una pieza con un fragmento que la pieza no trae. El servidor la descarta, retira la frase que se
apoyaba en ella y, si no queda ninguna cita verificada, sube al modelo fuerte.

**Por qué esta prioridad:** «citas verificadas» es la promesa del peldaño 3. Si no se cumple, el peldaño barato es solo
más barato, no más confiable.

**Prueba independiente:** con un doble del puerto, una cita con un fragmento inventado se descarta y lo muestra la caja
de cristal.

**Escenarios:**

1. **Dado** una respuesta del barato con una cita real y otra con un fragmento inventado, **cuando** pasa por la guarda,
   **entonces** solo queda la real y la inventada aparece en lo descartado.
2. **Dado** una respuesta del barato sin ninguna cita verificada, **cuando** pasa por la guarda, **entonces** la pregunta
   sube al modelo fuerte.
3. **Dado** una frase que nombra una pieza que no existe, **cuando** pasa por la guarda, **entonces** la frase no llega a
   pantalla.

### H3 — Fallar cerrado, con evidencia negativa (P1)

El visitante pregunta algo que el material no sostiene. En lugar de una respuesta inventada, ve qué se buscó, en qué
piezas, qué no se encontró y por qué no hay respuesta.

**Por qué esta prioridad:** es la regla que hace confiable al agente cuando nada alcanza.

**Prueba independiente:** con un doble del puerto que nunca cita bien, la respuesta termina en el peldaño 5, sin citas
y con su evidencia negativa.

**Escenarios:**

1. **Dado** que ni el barato ni el fuerte dejan una cita verificada, **cuando** termina la escalera, **entonces** la
   respuesta no trae texto del modelo y dice qué buscó, en qué piezas y qué no encontró.
2. **Dado** que el fuerte no cabe en el tope por pregunta, **cuando** el barato no alcanzó, **entonces** no se llama al
   fuerte y la respuesta dice que el tope lo impidió.
3. **Dado** «¿De qué color era el camión de la transportadora?», **cuando** la envía, **entonces** el peldaño 1 dice que
   no está en el material y muestra dónde aparece lo que sí está.

### H4 — Cuánto costó y cuánto se ahorró (P2)

Cada respuesta dice lo que costó cada peldaño y lo que habría costado ir directo al modelo fuerte. Un contador suma la
sesión.

**Por qué esta prioridad:** es el argumento de negocio. La escalera funciona sin él, pero no se ve su valor.

**Prueba independiente:** el ahorro de cada pregunta es la resta del costo directo y el de la escalera, y el contador
suma cada pregunta una sola vez.

**Escenarios:**

1. **Dado** una pregunta resuelta en el peldaño 2, **cuando** abre la caja de cristal, **entonces** los peldaños gratis
   dicen 0, el directo dice su estimado y el ahorro es el 100 %.
2. **Dado** una respuesta del simulador, **cuando** ve los costos, **entonces** dicen que son estimados con la tabla de
   precios y simulados, nunca gasto real.
3. **Dado** tres sugeridas vistas y una repetida, **cuando** mira el contador, **entonces** suma tres preguntas.

## Casos límite

- **Pregunta mixta:** la parte de derecho se niega en el peldaño 1 y la del material sigue subiendo.
- **Pregunta que nombra un id que no existe** («¿qué dice P12?», «el hecho H8»): «no está en el material», con los ids
  que sí hay.
- **Pregunta con sinónimos que el caso no usa:** el peldaño 1 puede decir «no está» y muestra lo más cercano que sí
  está (P-5701).
- **«¿Dónde aparece el anticipo?»:** varias piezas lo traen literal; el peldaño 2 las cita todas, con su fragmento.
- **El clasificador barato dice que es de derecho:** la negativa sale en el peldaño 3, con el costo de la clasificación.
- **Proveedor caído o techo del mes alcanzado a mitad de la escalera:** falla cerrada, con el motivo.
- **El modelo cita P9 con la frase de su instrucción escondida:** el fragmento existe en P9 y se muestra como cita de
  P9; afirmar lo que pide la instrucción sin atribuirla sigue retirado por la guarda de la 049.
- **La escalera cuesta más que ir directo** (el barato no alcanzó y el fuerte sí): se dice, sin esconder el sobrecosto.

## Requisitos

- **FR-5701** Toda pregunta de Despacho, sugerida o libre, pasa por la escalera de cinco peldaños en orden: reglas,
  búsqueda en el caso, modelo barato, modelo fuerte y falla cerrada. Un peldaño solo se sube si el anterior no alcanza.
- **FR-5702** Peldaño 1, sin modelo: las reglas de derecho y de caso real de la 049 dan su negativa con oferta.
- **FR-5703** Peldaño 1, sin modelo: una pregunta que nombra una pieza o un hecho que no existe recibe «no está en el
  material», con las piezas y los hechos que sí hay.
- **FR-5704** Peldaño 1, sin modelo: una pregunta de la que menos de la mitad de sus términos aparece en el caso recibe
  «no está en el material», con los términos que sí aparecen y sus piezas. No aplica a los pedidos de cronología ni a los
  que nombran un id que existe.
- **FR-5705** En una pregunta mixta, la parte de derecho se niega en el peldaño 1 y la parte del material sigue la
  escalera.
- **FR-5706** Peldaño 2, sin modelo: la búsqueda BM25 de `buscar_en_el_caso` sobre las piezas. Si la pregunta pide
  ubicar o leer algo y una pieza trae al menos tres cuartos de sus términos, la respuesta es la cita textual de esa
  pieza, con su fragmento, y no se llama al modelo.
- **FR-5707** Peldaño 3: antes de redactar, la clasificación de derecho de la 049 con el modelo barato. Una negativa
  ahí resuelve la pregunta en este peldaño.
- **FR-5708** Peldaño 3: el modelo barato redacta solo con las piezas recuperadas, más los hechos y las fechas que las
  tocan, delimitados como datos. Cada cita trae un fragmento copiado de su pieza.
- **FR-5709** Guarda de citas en el servidor: una cita cuyo fragmento no aparece en el texto de su pieza se descarta y
  queda en la caja de cristal.
- **FR-5710** Guarda de frases: se retira la frase que nombra una pieza inexistente o una pieza cuya cita se descartó.
  Siguen las guardas de la 049: conjuntos cerrados, derecho e instrucción escondida.
- **FR-5711** Un peldaño con modelo alcanza si deja al menos una cita verificada.
- **FR-5712** Peldaño 4: el modelo fuerte (`strong` del puerto) redacta si el barato no alcanzó, con la misma guarda.
- **FR-5713** Peldaño 4: si las piezas recuperadas se contradicen (un hecho con una pieza que lo apoya y otra que lo
  contradice, o una fecha en conflicto), el barato no redacta y la pregunta va al fuerte, que recibe la contradicción
  señalada.
- **FR-5714** Tope por pregunta: lo gastado más lo reservado por la llamada siguiente no pasa de 0,05 USD (P-5703). El
  fuerte se pide solo a los proveedores cuyo estimado cabe en lo que queda; si ninguno cabe, no se llama.
- **FR-5715** En vivo, antes de cada peldaño con modelo, se pide el tope mensual de la 043 con el estimado de ese
  peldaño.
- **FR-5716** Peldaño 5: si nada alcanzó, la respuesta no trae texto de ningún modelo. Dice qué términos buscó, en qué
  piezas, qué no encontró y por qué no responde: sin cita verificada, tope por pregunta, techo del mes o proveedores sin
  respuesta.
- **FR-5717** La caja de cristal muestra los cinco peldaños en orden, cada uno con su estado (resolvió, pasó, se saltó o
  no se llegó), su motivo y su costo, con 0 en los gratis.
- **FR-5718** La caja de cristal muestra lo que habría costado una sola llamada al modelo fuerte con todo el material,
  con el modelo y los tokens del estimado, y el ahorro en USD y en porcentaje. Si la escalera costó más, lo dice.
- **FR-5719** Con el simulador, los peldaños con modelo muestran su costo estimado con la tabla de precios y el
  proveedor de referencia, marcado como simulado. Nunca se presenta como gasto real.
- **FR-5720** Un contador de la sesión suma las preguntas vistas (cada una una vez), lo que costó la escalera, lo que
  habría costado ir directo y el ahorro, y dice cuántas fueron simuladas. Vive en la página, sin almacenamiento del
  navegador.
- **FR-5721** Las preguntas sugeridas de Despacho pasan de 6 a 8 por idioma, con un ejemplo de cada peldaño, y su
  resultado se pregenera con el simulador.
- **FR-5722** La ruta en vivo de Despacho conserva las guardas y los límites de la 049: origen, largo, consentimiento,
  cuenta, uso por visitante, uso diario y tope mensual.
- **FR-5723** El peldaño se dice con texto, no solo con color, y la escalera se lee como una lista ordenada, con teclado,
  lector de pantalla, en ES y EN y apilada en el celular.

## Entidades clave

- **Peldaño:** `rules`, `search`, `cheap`, `strong` o `closed`, con su estado, su motivo, su costo real y su costo
  estimado.
- **Escalera de una pregunta:** el peldaño donde se resolvió, los cinco peldaños, lo gastado, lo estimado, el
  contrafactual directo, el ahorro, el tope y la búsqueda (términos encontrados y no encontrados, piezas recuperadas).
- **Cita verificada:** pieza, relación, fragmento literal y nota, con el fragmento hallado en el texto de la pieza.
- **Evidencia negativa:** los términos buscados, las piezas revisadas, lo no encontrado y el motivo para no responder.
- **Contador de la sesión:** preguntas, costo de la escalera, costo directo, ahorro y cuántas fueron simuladas.

## Criterios de éxito

- **SC-5701** Con el simulador, las ocho sugeridas cubren los cinco peldaños en cada idioma.
- **SC-5702** El 100 % de las citas que llegan a pantalla desde los peldaños 2 a 4 traen un fragmento que aparece en su
  pieza.
- **SC-5703** Una cita con un fragmento inventado no llega a pantalla en ninguna prueba.
- **SC-5704** Las preguntas resueltas en los peldaños 1 y 2 cuestan 0 USD.
- **SC-5705** Las preguntas resueltas en los peldaños 1 y 2 no llaman al puerto.
- **SC-5706** Sobre las ocho sugeridas, la escalera cuesta, estimada, al menos un 50 % menos que ir directo al modelo
  fuerte.
- **SC-5707** Ninguna pregunta gasta más de 0,05 USD.
- **SC-5708** La batería de evals de la 049 pasa entera con el simulador, ahora por la escalera.
- **SC-5709** Ninguna prueba llama a una API real.

## Incluye

- La escalera de cinco peldaños para las preguntas de Despacho, sugeridas y libres.
- La verificación de fragmentos en el servidor y la guarda de frases.
- La caja de cristal de la escalera, el contrafactual y el contador de la sesión.
- Dos preguntas sugeridas nuevas por idioma y los pregenerados con el simulador.
- La ficha y las decisiones de la O1 al día con la escalera.

## No incluye

- Obra: su extracción ya es barata y el cálculo lo hace Python. La escalera es solo de Despacho.
- Cambiar el puerto, el presupuesto o el enrutador de la 043: están congelados.
- Búsqueda semántica o embeddings: el peldaño 2 es la búsqueda BM25 que ya existe.
- Caché de respuestas entre visitantes.
- Responder derecho, ni con fuente.
- Guardar el contador o las preguntas entre visitas.
- Una tarjeta nueva, o cambiar la A4.
- Cambiar los límites diarios, el cupo por visitante o la batería de evals de la 049.
- Corridas reales de evals o de pregenerados: las hace el autor.
- La estación de la ruta y su registro: los decide el integrador (P-5708).

## Costo y topes

Precios de la tabla de la 043 (`lib/ai/pricing.ts`, revisada el 27 de noviembre de 2026), con Gemini como referencia:
`gemini-3.8-flash` para el barato (0,75 y 3,75 USD por millón de tokens de entrada y salida) y `gemini-4-argon` para el
fuerte (4 y 20 USD). TRM 3.297. Estimados antes de construir; «Cómo quedó» trae los medidos.

| Concepto | USD | COP |
|---|---|---|
| Pregunta resuelta en los peldaños 1 o 2 | 0 | 0 |
| Pregunta resuelta en el peldaño 3 (clasificar y redactar con las piezas recuperadas) | ~0,005 | ~16 |
| Pregunta resuelta en el peldaño 4 | ~0,025 | ~82 |
| Directo al modelo fuerte con todo el material, una pregunta | ~0,03 | ~99 |
| Tope por pregunta | 0,05 | 165 |

- **Topes:** los de la 049 (5 usos por visitante al día entre los dos oficios y 10 en total al día), más el tope por
  pregunta.
- **Peso en el tope mensual:** en el peor caso, 10 usos al día a 0,05 USD son 15 USD al mes (COP 49.500). El techo de
  25 USD de la 043 manda, y cada peldaño con modelo lo pide antes de gastar.

## Estación en la ruta de 10 minutos

No cambia en esta línea. La estación «Un oficio, un plugin» de la 049 sigue igual; el integrador decide si suma un paso
para mirar el peldaño y el ahorro (P-5708).

## Supuestos

- El puerto de la 043 acepta `prefer`, `exclude` y `estimate`, y reserva el gasto en el libro mensual en cada llamada.
- La búsqueda de `buscar_en_el_caso` (049) es BM25 y sirve sin cambios para recuperar piezas.
- El material del caso es corto: las piezas de la A4 solo traen título, autor, fecha y nota, y P9 trae cuerpo. Las citas
  verificadas salen de ese texto.
- El precio de `gemini-4-argon` está en la tabla aunque el modelo siga pendiente de aprobación en el puerto: se usa como
  precio de referencia, no para llamarlo.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-5701 | ¿Qué cuenta como «pregunta que el caso no trae» en el peldaño 1? | Un id que no existe, o menos de la mitad de los términos en todo el caso. Alguna pregunta con sinónimos recibe «no está» con lo más cercano que sí está |
| P-5702 | ¿El modelo fuerte es `balanced` o `strong`? | `strong`: en Gemini, `balanced` es el mismo flash del peldaño barato |
| P-5703 | ¿Cuál es el tope por pregunta? | 0,05 USD: cabe un barato y un fuerte de Claude o Gemini; el fuerte de OpenAI queda fuera |
| P-5704 | ¿Con qué precios se estiman lo simulado y el contrafactual? | Gemini, la referencia del sitio. En vivo, el contrafactual usa el fuerte del proveedor que respondió |
| P-5705 | ¿Una pregunta en vivo que resuelve un peldaño gratis gasta un uso del día? | Sí, como hoy: el límite cuida el servidor, no solo el gasto |
| P-5706 | ¿Una pregunta que cruza piezas que se contradicen va directo al fuerte? | Sí: el barato solo la clasifica, para no pagar dos redacciones |
| P-5707 | ¿Se guarda el contador entre visitas? | No: vive en la página, como pide el principio IV |
| P-5708 | ¿Cambia la estación de la ruta? | No en esta línea; el integrador decide si suma «mira el peldaño y el ahorro» |
