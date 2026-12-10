# 041 — Revisión de los datos ficticios (P-4802, P-4904 y P-5002)

Para el autor. Estos datos están en producción desde el 9 de diciembre de 2026. El 10 de diciembre decidiste
revisarlos tú, y mientras tanto siguen visibles. Al terminar, dime «apruebo los datos ficticios» o qué cambiar, y lo
anoto en [aprobacion.md](./aprobacion.md).

## Primero: los teléfonos de la agenda de la floristería

`content/ailab/pyme/agenda.ts` trae seis clientes con nombre completo y celular, por ejemplo «310 555 0142». Las
direcciones son claramente falsas («Calle Ficticia 12 # 3-45»). Los celulares no: en Colombia el 555 no está
reservado para ficción, así que pueden ser números de personas reales, y el nombre al lado lo empeora.

**Recomendación:** cambiarlos por números que no puedan existir, como «300 000 0142», o mostrarlos ya enmascarados,
como «310 ••• 0142». Si me dices cuál, lo cambio y vuelvo a grabar el guion de respaldo de la B1 (unos 0,03 USD).

## Qué revisar, por demo

| Demo | Qué es | Dónde vive | Qué mirar |
|---|---|---|---|
| K1, Base de conocimiento honesta (048) | Rodamundo, una empresa inventada que alquila y repara bicicletas eléctricas en tres sedes. 24 documentos por idioma: bienvenida, tarifas, garantías, devoluciones, flota, taller, viáticos 2025 y 2026, promociones y otros | `content/ailab/kb/corpus/es/` y `content/ailab/kb/corpus/en/` | Que ninguna cifra, política o nombre se parezca a una empresa real. Cada documento abre con «Documento ficticio» |
| B1, Sé el dueño (050) | Girasol de Papel, una floristería ficticia del centro de Armenia (Quindío): catálogo, domicilios por zona (Centro, Norte, La Castellana, Sur), preguntas frecuentes, reglas de descuento y agenda | `content/ailab/pyme/business.ts`, `catalog.ts`, `faq.ts`, `agenda.ts` y `messages.ts` | Que no exista una floristería real con ese nombre en Armenia. Que los precios en COP sean creíbles. Los teléfonos de arriba |
| O1 y A4, Despacho (049) | «La cafetera que llegó abollada»: una clienta, una orden de compra n.º 0042, el comprobante del anticipo, capturas del chat con el vendedor y una remisión firmada | `content/ailab/showcases/despacho.ts`, `content/ailab/professions/despacho/` | Que no se parezca a un caso de tus clientes ni de la persona abogada con quien trabajas |
| O1 y A4, Obra (049) | Una fundida con cuantías y precios de ejemplo marcados como tales («no son de ningún proveedor ni de una obra real») | `content/ailab/showcases/obra.ts`, `content/ailab/professions/obra/` | Que ningún precio sea de un proveedor real. Las horas ahorradas salen como supuestos marcados (P-4902) |

## Lo que ya revisé yo

- En los archivos de las tres demos no hay correos ni NIT. Las direcciones de la agenda son todas inventadas a
  propósito.
- La lista privada de nombres revisa cada diff antes de cada push. Ninguno de estos archivos la disparó.
