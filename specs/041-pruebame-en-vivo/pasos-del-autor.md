# 041 — Lo que te toca a ti, paso a paso

Lo que decidiste el 10 de diciembre de 2026 y solo puedes hacer tú: crear cuentas y llaves, conectar clientes en tu
cuenta y probar con personas y teléfonos reales. Cuando termines un bloque, dímelo en el chat y yo sigo con mi parte.

## 1. Las llaves de Claude y OpenAI (unos 20 minutos)

Las dos van con 5 USD de prepago y **sin recarga automática**: el saldo es el tope. Los pasos completos están en
[configurar-claude.md](../043-tres-proveedores-y-arena/configurar-claude.md) y
[configurar-openai.md](../043-tres-proveedores-y-arena/configurar-openai.md). En corto:

1. En cada consola, crea un workspace o proyecto solo para el sitio (por ejemplo, **cherced-world**), y una llave con un
   nombre que diga para qué es.
2. Carga 5 USD y deja la recarga automática apagada. Si la consola ofrece un límite mensual, ponle 5 USD.
3. En Vercel, **Settings → Environment Variables**, crea `ANTHROPIC_API_KEY` y `OPENAI_API_KEY` en Production y Preview,
   con **Sensitive** activado.
4. Agrega las dos líneas a `.env.local`, en la raíz de `CHERCED-WORLD`. Ese archivo no se versiona.
5. Nunca pegues una llave en el chat ni en un archivo del repo.

**Después, yo:**
- confirmo en las páginas oficiales los precios de la tabla que aprobaste (P-4301), porque son del 27 de noviembre;
- corro `arena:run` (unos 0,16 USD más lo de OpenAI) y `evals:gates` (unos 0,80 USD), que ya autorizaste;
- redespliego `dev` para que la vista previa tome las llaves y compruebo la arena en vivo.

El techo de 25 USD al mes sigue mandando sobre todo.

## 2. El MCP en Claude.ai (5 minutos)

Claude Code ya quedó conectado el 10 de diciembre, solo en la carpeta del proyecto. Falta el conector de Claude.ai:

1. En Claude, abre **Configuración → Conectores** y elige **Agregar conector personalizado**.
2. Nómbralo «CHERCED-WORLD» y pega `https://cherced-world.vercel.app/api/mcp`. Déjalo sin autenticación.
3. En una conversación nueva, actívalo y pregunta: «¿Qué casos tiene Camilo con IA? Cítame las fuentes».
4. Dime «el conector de Claude funcionó» y anoto la fecha en `content/mcp/clients.ts`.

**El MCP Inspector, cuando quieras.** Se descarga con `npx @modelcontextprotocol/inspector`. Elige Streamable HTTP, pega
la misma URL y prueba **List Tools** y **Call Tool**.

## 3. La consulta al arquitecto (P-4105)

Pregúntale si las ideas generales que aprendiste de su proyecto se pueden usar en proyectos públicos y con qué crédito.
Mientras no responda:
- Forja sigue en el repo privado `CHERCED-DEV/forja`, creado el 10 de diciembre;
- la fase B de Forja espera.

## 4. Forja con pantalla compartida

El repo privado ya existe. Ábrelo en una sesión tuya de Claude Code con `claude --plugin-dir ./plugins/forja` y corre
`/forja` sobre uno de los encargos de muestra, con pantalla compartida, como lo harías en una entrevista.

## 5. Personas y conteos

- **Cronometrar la ruta de 10 minutos** con dos personas que no conozcan el sitio (SC-4201 y SC-4202). Anota cuánto
  tardaron y en qué estación se trabaron.
- **Cronometrarte con y sin Cotejo** al revisar una spec (T4739).
- **El conteo a mano del tablero** el día de la revisión: specs, archivos de prueba por tipo y commits de tres specs
  al azar (T4536).

## 6. Los datos ficticios y los teléfonos

Revisa [datos-ficticios.md](./datos-ficticios.md). Empieza por los celulares de la agenda de la floristería.

## 7. Los celulares

La lista para tu iPhone y tu Android la arma la línea 060 de responsive, con lo que arregle: `lista-celular.md`, en su
spec.
