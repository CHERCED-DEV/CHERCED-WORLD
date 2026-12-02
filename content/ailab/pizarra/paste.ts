import type { Localized } from '@/content/types'

export const PIZARRA_PASTE: Localized = {
  es: `Concurrencia optimista con ETag e If-Match
1. Cada lectura devuelve la versión del recurso en el encabezado ETag.
2. Cada escritura manda en If-Match la versión que leyó.
3. Si alguien escribió antes, el servidor no escribe y responde con el estado actual: aquí, 409; HTTP también admite 412.
4. El cliente mezcla su cambio sobre ese estado y reintenta con la versión nueva, o cede. Con un tope de reintentos.
5. Para crear solo si no existe: If-None-Match: *, que responde 412 si ya existe.
6. En el servidor, comparar la versión y escribir es una sola operación atómica de la base.

Cuándo no basta:
- Muchos escritores sobre el mismo recurso: los reintentos se disparan. Usa un lock con vencimiento o una cola.
- Varias personas editan el mismo texto a la vez, o sin conexión: usa un CRDT.
- Una regla que cruza varios recursos: usa una transacción o una saga.`,
  en: `Optimistic concurrency with ETag and If-Match
1. Every read returns the resource version in the ETag header.
2. Every write sends the version it read in If-Match.
3. If someone wrote first, the server does not write and answers with the current state: here, 409; HTTP also allows 412.
4. The client merges its change onto that state and retries with the new version, or yields. With a cap on retries.
5. To create only if it does not exist: If-None-Match: *, which answers 412 if it already exists.
6. On the server, comparing the version and writing is a single atomic database operation.

When it is not enough:
- Many writers on the same resource: retries pile up. Use a lock with an expiry or a queue.
- Several people edit the same text at once, or offline: use a CRDT.
- A rule that spans several resources: use a transaction or a saga.`,
}
