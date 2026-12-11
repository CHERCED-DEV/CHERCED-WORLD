# 061 — Tareas

- [x] T6101 Caso 16 en `content/projects.ts`, en español y en inglés, con el orden 6; los casos 1 y 3 a 11 bajan un
  puesto — cubre: FR-6101, FR-6102, FR-6104, FR-6106
- [x] T6102 Diagrama `public/assets/imgs/projects/rendir.svg`, de 960×640 — cubre: FR-6103
- [x] T6103 El mapa de Mini Cherced lista hasta 5 tecnologías por proyecto (`lib/ai/agent/knowledge.ts`) — cubre: FR-6105
  - Nota: con el caso 16 dentro, al visitante con más texto (el autor) le quedan 86 caracteres libres en español y 187 en
    inglés, después de reservar el margen de 10 tarjetas de la 058. El próximo proyecto ya no cabe sin recortar algo más.
- [x] T6104 Pruebas: completitud y confidencialidad con el caso 16 y una prueba propia, `tests/unit/portfolio/rendir.test.ts`
  — cubre: FR-6101 a FR-6106, SC-6102
  - Nota: también cambiaron las pruebas que fijaban la lista de 15 casos (orden, `ls projects/`, tarjetas, diagramas, sitemap
    y la tarjeta OG). El catálogo de tecnologías suma NestJS, JSON Schema y FastAPI. La prueba de privacidad del índice
    ahora busca `MONGODB_` (el nombre de las variables de entorno) en vez de `MONGODB`, porque MongoDB pasa a ser una
    tecnología pública del caso. La prueba de «busca en el texto» del asistente pregunta por Node.js en vez de MongoDB.
- [ ] T6105 Vista previa: `/es/portfolio/16` y `/en/portfolio/16` renderizados en el servidor — cubre: SC-6101
