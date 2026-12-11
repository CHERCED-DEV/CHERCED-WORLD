# Lista de 10 minutos en el celular — 060

Para el autor, en su iPhone y en un Android de gama media. Es lo que la auditoría con Playwright no puede ver: el zoom
de iOS al tocar un campo, el teclado de verdad y cómo se siente con el dedo.

**Dónde:** la vista previa de `dev` que te pase la integradora, o producción cuando esté en `main`. Abre el sitio en
Safari (iPhone) y en Chrome (Android), con la sesión normal, sin modo privado.

**Cómo mandar las capturas:** una por punto que falle, con el nombre del punto (por ejemplo «A6-2 iPhone»). Si todo
pasa, basta con decir «060 pasa en iPhone y en Android».

**Qué cuenta como falla:**
- la página se acerca sola al tocar un campo (en iPhone) y queda acercada;
- puedes mover la página de lado con el dedo;
- un botón, un campo o un texto se sale de su tarjeta o queda cortado;
- el teclado tapa el campo en el que escribes;
- un botón es difícil de tocar sin tocar otro.

## 1. AI Lab, en vertical (5 minutos)

Abre `/es/ai-lab`.

1. **A6 «¿Encajo en tu vacante?»:** toca «Probar».
   - A6-1: toca el campo de la vacante. La página no se acerca.
   - A6-2: el botón «Usar una vacante de ejemplo» cabe entero en la tarjeta (puede ir en dos líneas).
   - A6-3: tócalo y después «Analizar vacante». El resultado no se sale de la tarjeta.
2. **V2 «Texto → voz»:** toca «Probar».
   - V2-1: toca el texto y las dos listas, «Voz» y «Velocidad». La página no se acerca y las listas abren bien.
3. **V4 «Navega hablando»:** toca «Probar» y después el campo de texto. La página no se acerca, y la tecla de enviar
   del teclado dice «Ir» o «Enviar».
4. **B1 «Sé el dueño»:** toca «Probar» y escribe en el mensaje como cliente. La página no se acerca, y la tecla de
   enviar del teclado dice «Enviar».
5. **A3 «Crea tu skill»:** toca «Probar», llena el nombre y baja hasta el final del formulario. Nada se sale.
6. **V5 «Habla con mi portafolio»:** toca «Probar». El enlace «Llévalo contigo por el sitio» se toca sin esfuerzo.
   - V5-1: tócalo. Mini Cherced queda flotando abajo. Sus botones de minimizar y cerrar se tocan sin tocar el otro.
   - V5-2: solo si tienes sesión y la demo en vivo: toca el campo de texto de Mini Cherced. El panel sube con el
     teclado y el campo queda a la vista.

## 2. AI Lab, en horizontal (1 minuto)

Gira el teléfono con A6 abierta y con el teclado afuera.
- H-1: el campo en el que escribes se ve encima del teclado.
- H-2: no puedes mover la página de lado.

## 3. Contacto (1 minuto)

Abre `/es/contactMe`.
- C-1: toca el correo: sale el teclado con «@».
- C-2: toca el teléfono, si está: sale el teclado de números.
- C-3: el navegador te ofrece tu nombre y tu correo guardados.

## 4. Comentarios de un post (1 minuto)

Abre un post del blog, baja hasta los comentarios y toca «Comentar».
- B-1: la hoja sube con el teclado y el campo del comentario no queda tapado.
- B-2: la página no se acerca al tocar los campos.

## 5. Paleta y asistente (1 minuto)

- P-1: abre la búsqueda (la lupa) y escribe «cotejo». La hoja sube con el teclado, la página no se acerca y la tecla de
  enviar dice «Ir».
- P-2: abre el asistente y escribe una pregunta. Lo mismo, y la tecla dice «Enviar».

## 6. MCP y la terminal de «Sobre mí» (1 minuto)

- T-1: en `/es/mcp`, toca el campo de los argumentos. La página no se acerca. Las opciones de época se tocan sin
  esfuerzo.
- T-2: en `/es/aboutMe`, con el teléfono de lado, toca la terminal en cualquier punto de su caja. Sale el teclado y la
  página no se acerca.

## 7. «Mi cuenta» y el panel (1 minuto, solo si tienes sesión)

- M-1: en `/es/account`, los campos de tu perfil no acercan la página, y las opciones de la foto se tocan sin esfuerzo.
- M-2: en `/es/inbox`, escribe una respuesta a un mensaje. El campo no acerca la página y los botones caben.
- M-3: en `/es/inbox/blog`, toca el cuerpo de un borrador. La página no se acerca.

## Lo que mandas

| Punto | iPhone | Android |
|---|---|---|
| A6-1 a A6-3 | | |
| V2-1, V4, B1, A3, V5 | | |
| H-1, H-2 | | |
| C-1 a C-3 | | |
| B-1, B-2 | | |
| V5-1, V5-2 | | |
| P-1, P-2 | | |
| T-1, T-2 | | |
| M-1 a M-3 | | |

Marca cada casilla con ✓ o con el nombre de la captura que muestra la falla.
