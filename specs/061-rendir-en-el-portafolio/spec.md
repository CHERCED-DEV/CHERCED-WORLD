# 061 — Rendir en el portafolio

Pedido del autor, 11 de diciembre de 2026: «incluye este proyecto en nuestro portafolio», refiriéndose a
`hybrid-athlete-assistant`, su asistente de entrenamiento híbrido. Desde el 10 de diciembre el producto se llama
**Rendir**. Es para el entrevistador que busca un producto completo, de la web al motor, con IA bajo reglas, y no solo
demos sueltas.

Estado: provisional, 11 de diciembre de 2026. Se construye con las preguntas abiertas en su valor por defecto, y el autor
la confirma, la cambia o la tumba al revisarla.

## Qué hace

Suma un caso de estudio, el 16, a `content/projects.ts`, con el mismo molde que los casos 14 y 15: resumen, contexto,
rol, decisiones, resultado, tres puntos clave, cuatro tarjetas de decisión y un diagrama propio en SVG. Va en el orden 6,
al final de los casos de 2026, así que los de 2022–2023 bajan un puesto y conservan su orden entre ellos.

El repo de Rendir es privado (su ADR-0005) y el producto no está desplegado, así que el caso va **sin enlaces**, como el
14. Todo lo que dice sale de los documentos del repo y se puede verificar ahí: el README, la fuente de verdad del
producto, la constitución, el registro de ADR y el CHANGELOG.

## Qué prueba en la entrevista

- **Prueba 1, agentes:** el agente de Rendir propone y explica, pero no pone cargas ni dosis; eso lo hace el motor con
  reglas validadas, y al modelo le llegan parámetros, no los datos de la persona.
- **Prueba 2, valor de negocio:** un producto con su visión, sus no-objetivos y una métrica norte.
- **Prueba 3, calidad de código:** contratos primero en JSON Schema, Clean Architecture y ADR.
- **Públicos:** el AI Engineer y el full-stack senior con IA.

## Lo que se publica y lo que no

- **Se publica:** el nombre Rendir, qué hace, para quién, su arquitectura, sus decisiones y su estado real (prototipo,
  sin desplegar, piloto privado en espera).
- **No se publica:**
  - quiénes forman el piloto;
  - correos;
  - datos de salud o de entrenamiento;
  - capturas de la app, porque su sistema de diseño espera aprobación visual (ADR-0008);
  - enlaces al repo;
  - los nombres internos de sus líneas de trabajo.

## Requisitos

- **FR-6101** El caso 16 existe en español y en inglés, con el mismo molde que los casos 14 y 15, y lleva la época 2026.
- **FR-6102** El caso 16 va sin enlaces (`live` y `github` en `null`) mientras el repo sea privado.
- **FR-6103** El diagrama `rendir.svg` mide 960×640, trae su título y su descripción y muestra la web, la API, el motor,
  MongoDB, el agente y los contratos.
- **FR-6104** El caso no nombra a las personas del piloto ni trae correos, datos de salud o capturas de la app.
- **FR-6105** Mini Cherced conoce el caso: el mapa del sitio lista cada proyecto con hasta 5 tecnologías (antes 8), y
  la instrucción completa sigue cabiendo en `KNOWLEDGE_MAX_CHARS` con el margen de la 058 (FR-5810, FR-5811).
- **FR-6106** El orden de los casos sigue siendo consecutivo: 12, 13, 2, 14, 15, 16 y después los de 2022–2023.

## Criterios de éxito

- **SC-6101** `/es/portfolio/16` y `/en/portfolio/16` responden con el caso renderizado en el servidor.
- **SC-6102** Las pruebas de completitud, confidencialidad y del presupuesto de Mini Cherced pasan sin subir el tope.

## No incluye

- Enlaces al repo o a una demo, mientras el repo sea privado y el producto no esté desplegado.
- Una tarjeta del AI Lab o una estación de la ruta de 10 minutos para Rendir.
- Un post del blog sobre Rendir.

## Preguntas abiertas

| ID | Pregunta | Por defecto |
|---|---|---|
| P-6101 | ¿El mapa de Mini Cherced baja a 5 tecnologías por proyecto para que el caso quepa, o se sube el tope? | Baja a 5: libera unos 294 caracteres por idioma y el tope no sube |
| P-6102 | ¿Se publica el nombre Rendir antes del lanzamiento? | Sí, con el subtítulo «asistente de entrenamiento híbrido» |
| P-6103 | ¿Dónde va el caso? | En el orden 6, al final de los casos de 2026 |
| P-6104 | ¿Se suman capturas de la app cuando su sistema de diseño esté aprobado? | Más adelante, con el sí del autor |
