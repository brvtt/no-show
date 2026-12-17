# Stack y arquitectura — caso 1

Estado: **validado el 16-12-2026**. El stack de `docs/plan.md` se mantiene. Esta página explica por qué y cómo se arma el sistema. Si una regla de aquí choca con una decisión numerada del plan, manda el plan.

El diagrama interactivo está en `arquitectura.html`: cada caja se pulsa y el panel explica qué hace en el flujo. El PDF es una impresión de ese diagrama, `arquitectura.pdf`, en una hoja A4 apaisada. Si el dibujo cambia, el PDF se vuelve a generar desde el HTML.

## Decisión

Un solo repositorio TypeScript y un solo proceso Node 24.

| Módulo | Responsabilidad |
| --- | --- |
| `src/domain` | Reglas puras. Recibe la hora. No lee el reloj, no habla HTTP ni SQL. |
| `src/api` | Traduce el contrato HTTP, valida el cuerpo y escribe la respuesta. No recalcula la regla. |
| `src/db` | SQLite en memoria con `node:sqlite`, carga de los CSV al arrancar, SQL parametrizado. |
| `src/web` | Agenda, panel y recordatorios. No vuelve a ordenar la lista. |

Pruebas con Vitest. Interfaz con React y Vite, servida por el mismo proceso en producción. Los códigos N°231 viajan como identidad; el texto del CSV es una etiqueta de origen.

## Por qué este caso pide este corte

El problema es una agenda chica y determinista: unas 150 citas, 40 personas en espera, una secretaria y una jefa, sin autenticación y sin sistemas externos. La pantalla pide usuario y contraseña solo como acceso visual. Lo que la revisión mira es que las transiciones y el orden de la lista no fallen, que la pantalla se entienda y que el README diga las decisiones.

Eso premia reglas puras con pruebas, un borde HTTP que no confía en el cliente, y una pantalla de escritorio. No premia otro servicio, otra base ni otra capa. Aunque el dominio no estuviera escrito, el corte seguiría siendo este: un lenguaje, pruebas sin servidor, HTTP fino y la base que ya trae Node 24.

El plazo del correo es de unas 4 a 6 horas hasta el 22 de diciembre de 2026. El dominio del incremento 1 ya está escrito y probado. Cambiar de lenguaje ahora, además, gastaría ese tiempo en rehacer lo que ya cumple CA1–CA5.

La pantalla con React se mantiene a propósito, no solo porque ya estaba en el plan. El ciclo de ofrecer un cupo y ver a la siguiente se actualiza en la misma vista. Python serviría HTML y recargaría la página. Next.js acercaría la regla al componente. El 16-12-2026 se volvió a mirar ese punto como si no hubiera código, y se dejó React.

En esta máquina Node v24.21.0 abre `node:sqlite` en memoria. La demo pública es un proceso Node 24.24.0 en Render, en https://no-show-72y1.onrender.com. Al arrancar se vuelven a cargar los CSV. No hay módulo nativo que compilar y no hay Dockerfile. La pantalla se titula NO-SHOW.

## Comparación

| Criterio | Python, FastAPI, SQLite y HTML del servidor | Next.js en un solo proyecto | TypeScript, Hono, `node:sqlite`, React y Vite |
| --- | --- | --- | --- |
| Tiempo que queda | Hay que reescribir el dominio y las pruebas. | Reutiliza el dominio, pero hay que rearmar el proceso y la base. | Dominio, API y pantalla ya están. Cambiar de stack los reharía. |
| Pruebas de R1–R7 | Posibles, después de rehacerlas. | El dominio se puede probar; las rutas quedan más mezcladas con la interfaz. | El dominio se prueba sin servidor. La API se prueba con el router, sin abrir un puerto. |
| Pantalla de la secretaria | Alcanza con páginas servidas. Cada acción recarga. | Buena, con más marco del que la pantalla usa. | Buena para el ciclo de ofrecer, responder y ver a la siguiente. |
| Despliegue sin módulo nativo | SQLite viene con Python. | El build pesa más y hay que empaquetar el proceso. | Un proceso Node 24. `node:sqlite` ya viene en ese runtime. |
| Que la regla no se cuele en la pantalla | La página no tiene dónde recalcularla. | El riesgo es alto: la regla queda cerca del componente. | El riesgo existe y se corta así: la pantalla solo muestra lo que la API ya decidió. |

No aparece una cuarta opción que convenga con este plazo y este tamaño.

## Qué se descartó

**Python con FastAPI.** Menos piezas de interfaz y un solo proceso también en desarrollo. Se descarta porque obliga a reescribir el dominio ya probado, y porque FastAPI trae un validador genérico que el plan dejó fuera. La ventaja de «la pantalla no recalcula la regla» se obtiene igual si la API entrega las acciones legales y la siguiente persona.

**Next.js.** Une la interfaz y las rutas con menos ensamblaje. Se descarta porque acerca la regla a la pantalla y complica una base que nace y muere con el proceso. Para siete rutas y una pantalla de escritorio, el marco sobra.

La frase del plan que llama a la interfaz de Python «más pobre» no es el argumento que decide. El argumento es el costo de tirar el incremento 1 y el riesgo de mezclar la regla con la vista.

## Cómo se ejecuta

La API y la pantalla ya corren.

- **Hoy.** `npm start` ejecuta `node --experimental-strip-types src/server.ts`. Sin `HOST`, el proceso escucha solo en `127.0.0.1`, en `PORT` o el 3000, abre SQLite en memoria y carga los CSV. `HOST=0.0.0.0` es la escucha del hosting. Hono no trae servidor de Node: `src/server.ts` traduce `node:http` a `app.fetch`. Si existe `dist/`, ese mismo proceso sirve la pantalla construida.
- **Desarrollo de la pantalla.** `npm run dev` sirve la interfaz con Vite y proxifica `/api` al proceso Node. El navegador ve un solo origen en `http://localhost:5173/`. No se abre CORS. La política de contenido estricta de las directrices se aplica al servir `dist/`, porque en desarrollo rompería la recarga de Vite.
- **Quien revisa.** Puede abrir https://no-show-72y1.onrender.com sin instalar nada. En local, `npm run build` y después `npm start`. El mismo proceso sirve la API y los archivos de `dist/`. Sin `HOST` escucha `PORT` solo en `127.0.0.1`. En Render, `HOST=0.0.0.0`.
- **Arranque.** Base nueva en memoria. Carga de los CSV sin modificar `data/01_no_show`. El reloj de la demo parte en 2026-12-16 12:00 y vive en el servidor. El dominio no llama a `Date.now()`. La ventana de riesgo no se mueve con ese reloj.
- **Identificadores.** La base asigna el id de la cita recuperada y la clave de cada oferta. El dominio devuelve la cita nueva sin id.
- **Cupo liberado.** No se infiere de una fila que ya venía `cancelada`. Se guarda el resultado de la transición. Las cinco cancelaciones del paquete no generan oferta al cargar.

Node 24 es parte del stack. `package.json` declara `engines` con `node` `>=24`, para que un hosting no construya con otro Node. No es otra librería.

Hono 5 habla la API Fetch y no trae un servidor de Node en el paquete. Para escuchar basta un puente corto con `node:http` que llame a `app.fetch`. No se agrega `@hono/node-server` mientras ese puente alcance. Si no alcanza, esa dependencia pide el sí que el plan ya exige para cualquier paquete no nombrado.

## Lecturas que mandan, donde los textos chocan

Estas no cambian el stack. Evitan que el incremento 2 implemente la frase vieja.

1. **Ofertas.** La decisión 5 del plan manda sobre «ofertas solo de inserción» en las directrices y en el párrafo del incremento 2. La fila nace al registrar la respuesta. Si rechaza o no contesta, en el mismo paso se inserta la siguiente con respuesta vacía. Esa respuesta vacía se completa una sola vez. Una respuesta ya escrita no se cambia ni se borra. En la base, eso es un solo `UPDATE` de la respuesta nula, más los `INSERT`. No hay `DELETE`.
2. **Pruebas de dominio.** «Sin disco» en la tabla de directrices se lee como sin servidor y sin base. El plan manda leer `ejemplos_aceptacion.json`. Las pruebas del incremento 1 leen ese oráculo y los CSV. El dominio no los lee.
3. **Riesgo.** La decisión 8 manda: historial más las citas de la agenda ya marcadas `no_asistio`, del 17-09-2026 al 16-12-2026 inclusive. Con solo el historial hay 10 pacientes. Al sumar la agenda entra PAC-239. El enunciado dice 10 porque no contaba la agenda. El código sigue la decisión 8.
4. **Cinco mil personas.** La respuesta para el README es esta: un índice por especialidad y centro reduce el conjunto, y el dominio ordena ese subconjunto con el mismo comparador de las pruebas. No es un sort en la pantalla. Ordenar miles de filas en memoria no es el problema. La frase del plan que dice «el orden es la consulta indexada» se lee así, no como un `ORDER BY` que decida la prioridad clínica.

## Lo que esta auditoría no adopta

- Sacar de la lista a quien ya aceptó otro cupo. La regla solo impide una cita activa que se solape con esa hora. Ofrecerle un cupo de otra hora sigue permitido. Cambiarlo sería una regla nueva.
- Impedir que el reloj de la demo retroceda. El plan dice que la demo puede moverlo. No se cierra aquí.
- Rehacer el dominio para que devuelva solo el delta de ofertas. La lista completa alcanza para el incremento 2. Si al persistir resulta frágil, se ajusta entonces, con una prueba.

## Piezas que el plan no nombra

Se instalaron al construir la pantalla, con un sí: `react-dom`, `@types/react`, `@types/react-dom` y `@vitejs/plugin-react`. React en el navegador no monta sin el paquete del DOM. El `tsconfig` de la raíz incluye DOM y JSX, y `npm run typecheck` cubre la pantalla.

`@hono/node-server` no entra mientras el puente con `node:http` sirva.

## Cómo se revisó

Tres lecturas en paralelo, el 16-12-2026, sobre el plan, las directrices, el caso, el paquete y el dominio ya escrito. Las tres mantienen el stack. Una contrastó las alternativas. Otra intentó cambiarlo. La tercera buscó contradicciones entre documentos y código.

Además se ejecutó en esta máquina:

```
node -e "import { DatabaseSync } from 'node:sqlite'; ..."
```

Node v24.21.0 abrió una base en memoria. En esa salida no apareció un aviso de módulo experimental.

En `node_modules/hono/package.json` (Hono 5.0.3) el servidor de Node no es un export del paquete. `@hono/node-server` figura solo como dependencia de desarrollo de Hono, no de esta aplicación.
