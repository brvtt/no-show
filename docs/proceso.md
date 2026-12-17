# Bitácora del proceso

Memoria de trabajo de este repositorio. Al cierre, el README de la entrega se contrasta con este archivo: decisiones, orden de construcción, qué quedó fuera y cómo se usó la IA.

Cada entrada nueva se agrega al final. No se reescribe la historia para que quede más limpia.

## Cómo anotar

- Fecha y qué se hizo.
- Decisión, motivo y opciones que quedaron sobre la mesa.
- Qué hizo la IA y qué se revisó a mano o con una prueba.
- Horas aproximadas, cuando las tengamos.

## 2026-12-16 — Contexto y elección del caso

Se recorrió el sitio público de Talento UC CHRISTUS y se guardó el correo del desafío en `docs/instrucciones-desafio.md`.

Decisión: resolver el problema 1, No-show, agenda ambulatoria. Motivo: es el caso más cercano al producto del cargo (agenda, lista priorizada, registro de ofertas) y muestra full-stack y back-end en una sola entrega. El problema 6 queda como el caso de machine learning. El problema 5 queda como el caso de integración. El enunciado del caso 1 quedó en `docs/caso-1-no-show.md`.

La elección en el sitio es irreversible. La persona que postula la confirmó.

## 2026-12-16 — Revisión del paquete

El paquete está en `data/01_no_show` y no se modifica: es la evidencia del desafío. El contraste con el enunciado quedó en `docs/caso-1-no-show.md`, sección «Contraste con el paquete».

Hechos que condicionan el diseño:

- El reloj del dominio es el 16-12-2026 a las 12:00. Usar la hora real del servidor entre el 17 y el 22 de diciembre dejaría todas las citas en el pasado.
- La agenda es de CEN-01 aunque el CSV no trae `centro_id`.
- El estado persistido se llama `llego`.
- Las cancelaciones que ya vienen en el archivo no tienen hora de cancelación: no generan ofertas al cargar.
- La prioridad se ordena por un rango explícito (Alta, Media, Baja), no alfabéticamente.
- La especialidad se identifica por el código N°231. El nombre del archivo y el valor oficial difieren en cuatro especialidades.
- La ventana de riesgo es de 90 días. Contar todo el historial marca mal a PAC-028, PAC-042 y PAC-173.

## Decisiones vigentes

| Tema | Decisión | Estado |
| --- | --- | --- |
| Caso | Problema 1 | Tomada |
| Paquete de datos | Solo lectura en `data/01_no_show` | Tomada |
| Memoria del proceso | Este archivo, más el plan en `docs/plan.md` | Tomada |
| Entrega | Repositorio git público. La URL desplegada suma y se intenta después de que la solución funcione en local | Tomada |
| Stack y orden de construcción | Ver `docs/plan.md`, auditado contra `docs/directrices.md` | Cerrado. El incremento 1 quedó implementado el 16-12-2026. Publicar y desplegar siguen pidiendo un sí |
| Reglas, módulos, pruebas y seguridad | Decisiones numeradas en `docs/plan.md` | Cerradas el 16-12-2026 |
| Reloj | Fijado al 16-12-2026 12:00, movible en la demo. El dominio recibe la hora y no usa el reloj del sistema | Cerrada |
| Máquina de estados | Literal: `agendada` no pasa directo a `llego` | Cerrada |

## Uso de IA hasta aquí

La IA recorrió el sitio, contrastó los seis problemas con la rúbrica y el cargo, y recomendó el caso 1. La elección la tomó la persona que postula. Después la IA leyó el paquete, contó filas y comprobó CA1, CA5 y los dos ejemplos adicionales contra los CSV. Esos conteos se revisaron en la salida del script, no se dieron por buenos sin ejecutarlos. Aún no hay código de la solución.

## 2026-12-16 — Cómo se entrega

Decisión: la entrega principal es el enlace de un repositorio público. La URL desplegada suma y vale la pena, y se intenta solo después de que la solución funcione en local. Si el hosting no alcanza a quedar listo, el repositorio igual cumple el formulario.

Esta carpeta todavía no es un repositorio git. El comando `gh` no está instalado. Node v24.21.0 sí está, y `node:sqlite` abrió una base en memoria en esta máquina. Por eso el plan deja de usar un módulo nativo de SQLite: el mismo proceso puede construirse en un hosting gratuito.

El despliegue previsto, cuando haya un sí, es un servicio web de Render sobre ese repositorio público. Al arrancar se cargan los CSV. No se publica nada en este paso.

## 2026-12-16 — Directrices y auditoría del plan

Se escribieron las directrices en `docs/directrices.md` a partir de las skills del proyecto y de fuentes públicas (Fowler, Google Testing Blog, Kent C. Dodds, Playwright, Vitest, OWASP Top 10 2025 y sus cheat sheets, Node.js, MDN, Apple HIG, guía de TypeScript de Google y GitHub).

Tres búsquedas en paralelo, revisadas antes de adoptarlas:

- Pruebas: el peso queda en Vitest sobre las reglas. Playwright no entra en la entrega base.
- Seguridad: validación, SQL parametrizado, errores sin stack, cabeceras mínimas, sin CORS y sin secretos. Login, cifrado de la base y WAF quedan fuera.
- Arquitectura e interfaz: cuatro módulos y una pantalla de escritorio sobria. Sin hexagonal, CQRS ni microservicios.

Con eso se auditó `docs/plan.md`. Se cerraron el contrato HTTP, el significado de liberado y recuperado, el estado de la cita nueva al aceptar, la ventana de riesgo y el corte de pruebas. Sigue abierto solo el sí para instalar y programar, y más adelante el sí para publicar el repo y para desplegar.

La IA redactó las directrices y propuso los cierres. Los conteos del paquete que sostienen los ejemplos ya se habían ejecutado en el paso anterior. No se instaló nada ni se escribió código de la solución.

## 2026-12-16 — Cierre previo a programar

Revisión final del caso contra el plan. Dos ajustes, sin reglas nuevas:

- Elegir el día (16, 17 o 18 de diciembre) entra en la pantalla de la secretaria. Había quedado como plus y la demo no se puede hacer sin eso. El filtro por centro sigue siendo plus.
- La oferta se guarda al registrar la respuesta. Si rechaza o no contesta, la siguiente queda abierta en la misma operación. Mirar quién sigue no escribe una fila.

Con eso el caso y la documentación quedan listos para el incremento 1. Sigue haciendo falta el sí para instalar dependencias y programar.

## 2026-12-16 — Estructura del repositorio

Esta carpeta es el repositorio que se va a publicar. La persona que postula hace `git init`. No se inicializó git desde aquí.

El paquete oficial salió de `docs/` y quedó en `data/01_no_show/`, sin cambiar su contenido. La documentación se queda en `docs/`. El mapa de lo que existe y de lo que se va a crear está en `docs/estructura.md`. Se agregaron `.gitignore` y un README corto que no describe una aplicación todavía inexistente. `src/` se crea al empezar el incremento 1.

Los commits de este repositorio se escriben en español. El tipo (`docs`, `feat`, `fix`) queda en inglés, según Conventional Commits. La primera línea es corta; el cuerpo se usa cuando el cambio junta varias cosas, como este registro inicial.

## 2026-12-16 — Entrada para agentes

Se contrastó el repositorio con el formato abierto [AGENTS.md](https://agents.md/). Cursor lo lee en la raíz como alternativa simple a `.cursor/rules`. No hace falta un segundo sistema de reglas: duplicarlo haría que las instrucciones se separen.

Se agregó `AGENTS.md` en la raíz. Es un índice corto. El caso, el plan y las directrices siguen en `docs/`. No se crearon `CLAUDE.md` ni reglas `.mdc`. `.DS_Store` ya está en `.gitignore` y no forma parte del proyecto.

## 2026-12-16 — Incremento 1: dominio y pruebas

El sí para instalar y programar llegó en este paso. No se reabrieron el caso, las reglas ni la estructura. No se publicó el repositorio ni se desplegó nada.

Antes de escribir código se contrastó el plan con `data/01_no_show`. Un script de Node recontó filas y estados. Confirmó CIT-0068, CIT-0088, CIT-0086, las cinco citas `cancelada`, la ausencia de `llego`, los códigos N°231 y la ventana de riesgo. El historial termina el 15-12-2026 y no se pisa con las inasistencias de la agenda del 16-12.

Matiz, sin cambiar la regla: la decisión 8 suma el historial y las citas ya marcadas `no_asistio`. Con solo el historial hay 10 pacientes en riesgo. Al sumar la agenda entra PAC-239 (historial el 06-12 y agenda CIT-0026 el 16-12). PAC-028, PAC-042 y PAC-173 siguen fuera: una de sus dos inasistencias es anterior al 17-09. En dermatología, PAC-060 y PAC-061 tienen la misma prioridad Alta; PAC-060 va antes por fecha de ingreso y se salta por CIT-0086. El orden implementado es el del plan.

Quedó `src/domain` en funciones puras: estados, liberación del cupo a los 60 minutos, orden de la lista, elegibilidad, registro de ofertas (la respuesta vacía se completa una sola vez y una respuesta escrita no se cambia), riesgo anclado al 16-12-2026 y el valor oficial N°231. El dominio recibe la hora y no llama a `Date.now()`. No lee los CSV. Las pruebas sí leen `ejemplos_aceptacion.json` y el paquete, como oráculo.

Dependencias instaladas, solo las que nombra el plan: `hono` ^5.0.3, `react` ^19.3.1, `typescript` ^7.0.2, `vitest` ^5.1.2 y `vite` ^8.4.4. Hono, React y Vite quedan declarados y este incremento no los importa. No se instaló `react-dom`, Playwright, Zod ni otro validador. `package-lock.json` se versiona.

La IA escribió el dominio y las pruebas. El contraste de los CSV se revisó con la salida del script, no se dio por bueno sin ejecutarlo. La suite se ejecutó:

```
npm test
```

Vitest v5.1.2. 4 archivos, 25 pruebas, todas pasaron. Duración 91 ms. Código de salida 0.

```
npm run typecheck
```

`tsc --noEmit`. Sin errores. Código de salida 0.

El incremento 2 no está empezado.

## 2026-12-16 — Auditoría del stack, antes de seguir

Tres lecturas en paralelo, antes de abrir el incremento 2. Las tres mantienen el stack: TypeScript, Hono, `node:sqlite`, React y Vite, en un solo proceso. Python con FastAPI y Next.js se vuelven a descartar. El motivo que decide no es que la interfaz de Python sea pobre: es que el dominio ya está probado y que la regla no debe vivir en la pantalla.

No se cambia una regla cerrada. Quedan frases por alinear, y se anotan para no implementarlas al revés:

- «Ofertas solo de inserción» pierde frente a la decisión 5. La respuesta vacía se completa una sola vez. Una respuesta escrita no se toca.
- La respuesta de las 5.000 personas es un filtro por especialidad y centro, y el mismo orden del dominio sobre ese subconjunto. No es un `ORDER BY` que decida la prioridad.
- Con solo el historial hay 10 pacientes en riesgo. Al sumar la agenda entra PAC-239. Manda la decisión 8.

No se adopta sacar de la lista a quien ya aceptó otro cupo, ni trabar el reloj para que solo avance. Eso sería una regla nueva.

Se comprobó de nuevo `node:sqlite` en Node v24.21.0: abrió una base en memoria y en esa salida no hubo aviso de módulo experimental. Hono 5.0.3 no exporta un servidor de Node. Para escuchar se usará un puente con `node:http`, no un paquete nuevo, mientras alcance.

La decisión y el dibujo quedaron en `docs/arquitectura/`: `stack.md`, `arquitectura.html` y `arquitectura.pdf`. El PDF se generó con Chrome headless desde el HTML: 4 páginas, 104200 bytes, cabecera `%PDF-1.4`. El HTML se abrió en el navegador en `http://127.0.0.1:8765/arquitectura.html`: se vio el arranque y, al pulsar «Registrar respuesta», el flujo de la oferta. No se instaló nada. No se publicó nada. El incremento 2 sigue sin empezar.

## 2026-12-16 — Diagrama y pregunta de stack sin contar el avance

El HTML de arquitectura se rehízo como diagrama: módulos, flechas y la máquina de estados. Los flujos se recorren con los botones. Se abrió en el navegador, se avanzó el arranque y se pulsó «Ofrecer»: la llamada va de la pantalla a la API y Datos queda marcado como que no escribe.

Sin contar el código ya escrito, el núcleo sigue siendo el mejor corte para este caso: TypeScript, Vitest, Hono y SQLite en un proceso Node. La única pieza que se reconsideraría es React con Vite, porque la pantalla de la secretaria no necesita un cliente aparte. No se cambia: el plan sigue con esa interfaz. Python y Next.js siguen descartados.

## 2026-12-16 — Diagrama por cajas y stack confirmado

Se redibujó `docs/arquitectura/arquitectura.html` como diagrama de contenedores: límite naranja del proceso, color por tipo y flechas con nombre. Al pulsar una caja, el panel dice qué hace y qué no hace. Los flujos y la máquina de estados siguen, y también escriben en ese panel. La decisión de stack quedó anotada en `docs/arquitectura/stack.md`, incluida la de mantener React después de mirarlo como si el dominio no existiera.

## 2026-12-16 — Incremento 2: datos y API

Se cargan los CSV en SQLite en memoria al arrancar, sin modificar `data/01_no_show`. Las cinco citas que ya venían `cancelada` no quedan liberadas. La API no recalcula la regla: pide el resultado al dominio y la base guarda eso.

La decisión 5 manda sobre la frase «ofertas solo de inserción». Mirar a la siguiente persona no escribe. La fila nace al registrar la respuesta. Si rechaza o no contesta, en el mismo paso se inserta la siguiente con respuesta vacía. Esa respuesta vacía se completa una sola vez. Una respuesta escrita no se cambia y no hay `DELETE`. Aceptar crea una cita nueva `confirmada` en el mismo profesional, box y hora.

El 404 es una cita que no existe. Una persona que no es la siguiente, en una cita que sí existe, responde 409. Un cuerpo inválido, un campo de más o un cuerpo que pasa de 32 KB responde 400. El 500 dice «Error interno» y el detalle queda en el log. El log de acceso guarda método, ruta, estado y duración, no el cuerpo. No hay CORS. El SQL va con parámetros.

`npm start` levanta el proceso con `node --experimental-strip-types`. Escucha `PORT` o 3000. No se instaló ningún paquete nuevo. No se publicó ni se desplegó.

La IA escribió la carga, las rutas y las pruebas. Se ejecutó:

```
npm test
```

Vitest v5.1.2. 6 archivos, 37 pruebas, todas pasaron. Duración 143 ms. Código de salida 0.

```
npm run typecheck
```

`tsc --noEmit`. Sin errores. Código de salida 0.

Además se levantó el proceso en el puerto 8768 y se llamó la agenda del 16-12 (51 citas, PAC-052 en CIT-0049 con riesgo), una transición `atendida` → `no_asistio` (409) y una cita inexistente (404). El proceso se detuvo después. El incremento 3 no está empezado.

## 2026-12-16 — README al día con lo que ya corre

El correo pide un README con decisiones y con el uso de la IA, y una forma de ejecutar la entrega. El README de la raíz todavía decía que la aplicación no estaba escrita. Eso contradecía el incremento 2.

Se reescribió `README.md` con el contraste contra el correo, los comandos `npm test`, `npm run typecheck` y `npm start`, las decisiones que ya rigen y lo que falta. No lleva nombre ni correo. Las horas no se inventan.

También se corrigieron las frases que seguían diciendo que no había repositorio, que el código no podía empezar o que la API no estaba construida: `docs/plan.md`, `docs/directrices.md`, `docs/estructura.md`, `docs/arquitectura/stack.md` y `AGENTS.md`. La regla nueva es que cada cambio revisa la documentación que afecta y la actualiza en el mismo commit. La historia de esta bitácora no se reescribe.

## 2026-12-16 — Incremento 3: pantalla de la secretaria

La secretaria elige el día, fija el reloj y opera solo las acciones que devuelve la API. La jefa ve la misma agenda y no tiene botones. La pantalla no reordena la lista ni decide la transición. Los nombres oficiales N°231, el panel y los recordatorios quedan para el incremento 4.

Se instaló, con un sí, lo que la pantalla necesita y el plan no había declarado todavía: `react-dom` ^19.3.1, `@types/react` ^19.3.4, `@types/react-dom` ^19.3.0 y `@vitejs/plugin-react` ^6.3.1. No se instaló Playwright ni Testing Library. No hay Docker: fijaría Node 24, pero quien revisa igual tendría que instalar Docker. La vía en la que no se instala nada es la URL, y esa sigue pidiendo un sí aparte.

Al registrar un rechazo, la agenda no cambia de cita ni de bandera `liberado`, así que el efecto no volvía a pedir la siguiente persona y el panel se quedaba en la anterior. `refresh` ahora vuelve a pedirla. Se vio en el navegador: después del arreglo, rechazar a PAC-031 pasó el panel a PAC-042 sin recargar.

La IA escribió la pantalla y el arreglo. Se ejecutó:

```
npm test
```

Vitest v5.1.2. 6 archivos, 38 pruebas, todas pasaron. Duración 159 ms. Código de salida 0.

```
npm run typecheck
```

`tsc --noEmit`. Sin errores. Código de salida 0.

```
npm run build
```

Vite v8.4.4. Salió `dist/index.html`, `dist/assets/index-CypCvHEW.css` (2.65 kB) y `dist/assets/index-CM3R5AIr.js` (225.47 kB). Código de salida 0.

En el navegador, `http://localhost:5173/` (Vite no abre `127.0.0.1`). El 16 de diciembre, PAC-052 en CIT-0049 muestra «Riesgo de inasistencia» y CIT-0001, atendida, no ofrece acciones. Con el reloj en `2026-12-17 09:00`, cancelar CIT-0068 dejó el cupo liberado: siguiente PAC-022, salto de PAC-070 por otro centro. Rechazar a PAC-022 dejó a PAC-014. En modo jefa el texto dice que la agenda se consulta y no hay botones. La cancelación a las 09:30 no se repitió en esta base, que ya tenía el recorrido de las 09:00; esa regla sigue cubierta por las pruebas de la API. El incremento 4 no está empezado.

## 2026-12-16 — Incremento 4: panel, recordatorios y nombres N°231

La pantalla muestra lo que la API ya calculaba. La jefa ve liberados, recuperados y el historial de ofertas. Los recordatorios salen en el orden del servidor, la cita más próxima primero. La agenda, la lista y el centro usan el valor oficial N°231: Cardiología, y el código 48 como «Psiquiatría Adulto», no como «Salud mental». Un salto por otro centro trae la comuna y la región. Mirar a la siguiente persona sigue sin escribir una oferta.

No se instaló ningún paquete. No se publicó ni se desplegó.

La IA escribió las etiquetas en la API, la pantalla y la prueba nueva. Se ejecutó:

```
npm test
```

Vitest v5.1.2. 6 archivos, 39 pruebas, todas pasaron. Duración 174 ms. Código de salida 0.

```
npm run typecheck
```

`tsc --noEmit`. Sin errores. Código de salida 0.

```
npm run build
```

Vite v8.4.4. Salió `dist/index.html`, `dist/assets/index-BLTrJ5pd.css` (3.35 kB) y `dist/assets/index-BCyTNoBx.js` (227.93 kB). Código de salida 0.

En `http://localhost:5173/` el primer recordatorio es PAC-052, CIT-0049, Cardiología, 14:00. El centro dice Providencia, Metropolitana de Santiago. No aparece «Salud mental». En modo jefa el panel parte en 0 liberados y 0 recuperados. Con el reloj en `2026-12-17 09:00`, cancelar CIT-0068 deja 1 liberado, 0 recuperados y el historial vacío, porque mirar no registra una oferta. La siguiente persona es PAC-022 y PAC-070 se lee «otro centro · Ñuñoa, Metropolitana de Santiago». La jefa no tiene botones. El incremento 5 no está empezado.

## 2026-12-16 — Incremento 5: README contrastado con el correo

El correo pide un problema, el paquete ficticio y una entrega por repositorio, URL o ZIP de hasta 50 MB, con un README de decisiones y de uso de la IA. La revisión es ciega. Las horas son opcionales y no se inventan. El plazo sigue siendo el 22 de diciembre de 2026 a las 23:59, hora de Chile.

El README ya tenía las decisiones, el orden de las 5.000 personas, lo que quedó fuera y cómo se revisó la IA. Faltaba el camino de quien revisa: un solo proceso. Ahora el README manda `npm install`, `npm test`, `npm run typecheck`, `npm run build` y `npm start`, y abrir `http://127.0.0.1:3000/`. Los dos procesos de Vite quedan como desarrollo. `package.json` declara `engines` con Node `>=24`. No hay nombre ni correo de quien postula.

No se publicó ni se desplegó. Eso sigue pidiendo un sí.

Se ejecutó `npm audit --audit-level=high`: 0 vulnerabilidades. El proceso del puerto 3000 respondió 200 a la página, al JavaScript, a la hoja de estilo y a la agenda. En el navegador, `http://127.0.0.1:3000/` mostró la pantalla construida: Providencia, Cardiología, Psiquiatría Adulto y el panel de la jefa. Esa base ya tenía la cancelación de CIT-0068, así que el panel marcaba 1 liberado y 0 recuperados. Sin `node_modules`, `dist` ni `.git`, la carpeta mide 0,45 MB.

## 2026-12-16 — Pantalla NO-SHOW, acceso visual y lectura de las reglas

La persona que postula pidió un acceso que se parezca a un sistema real, pantallas separadas por perfil, una agenda que quepa en la ventana, el nombre NO-SHOW, profesionales reconocibles y una explicación visible de recordatorio, liberado, recuperado y oferta.

Decisión: el acceso no autentica. Pide usuario y contraseña, exige que ambos tengan texto y no los comprueba ni los guarda. El perfil abre la pantalla de la secretaria o la de la jefa. Cada entrada vuelve al 16 de diciembre y al profesional 01. Cerrar sesión vuelve al acceso. La jefa no mueve el reloj ni ve botones de la agenda. La secretaria no ve el panel.

La agenda queda fija en el alto de la ventana. Cada profesional se elige con un icono de persona. «Todos» pagina el día de a 10. La búsqueda filtra paciente, cita o especialidad dentro de esa vista. Un icono abre la regla de profesional, recordatorio, riesgo, reloj, estados, liberado, recuperado y oferta. Oferta se explica como a quién, cuándo y qué respondió.

No se instaló nada. No se publicó ni se desplegó. La API no cambió.

Se ejecutó:

```
npm test
```

Vitest v5.1.2. 6 archivos, 39 pruebas, todas pasaron. Duración 168 ms. Código de salida 0.

```
npm run typecheck
```

`tsc --noEmit`. Sin errores. Código de salida 0.

```
npm run build
```

Vite v8.4.4. Salió `dist/index.html`, `dist/assets/index-32LkKt3k.css` (7.66 kB) y `dist/assets/index-CwQIwYKP.js` (238.14 kB). Código de salida 0. Este build incluye que cada entrada vuelva al 16. El `tsc --noEmit` de después de ese ajuste también salió sin errores.

En el navegador, `http://localhost:5173/`, antes de fijar el día 16 como inicio de cada entrada: el acceso se llama NO-SHOW y Entrar sigue deshabilitado hasta escribir usuario y contraseña. Como secretaria, el profesional 01 del 16 muestra a PAC-052 con riesgo y los botones Confirmar, Cancelar y No asistió. Una cita atendida no ofrece acciones. El icono de recordatorio explica que no se envía un mensaje. Pulsar el recordatorio de PAC-209 abre el 17, el profesional 03 y esa cita. «Todos» pagina 1–10 de 51 y la siguiente página es 11–20, donde está CIT-0068. Como jefa, el panel explica liberados, recuperados y ofertas, el reloj no se edita y no hay botones de la agenda. El proceso del puerto 3000 sirve la pantalla construida.

## 2026-12-16 — Confirmación, cita recuperada, ajustes y pantallas angostas

La persona que postula pidió que un botón no actúe al primer toque, que el error salga en un cuadro, que aceptar un cupo esconda Acepta / Rechaza / No contesta, que la cita nueva se pueda seguir desde la cancelada, color en el panel de la jefa, un menú con tema oscuro y reinicio de la demo, y que la pantalla sirva en escritorio, portátil, tablet y teléfono.

Decisión: confirmar abre un cuadro y Volver no escribe. El error usa el mismo cuadro. Aceptar guarda el id de la cita cancelada en la cita nueva (`origenCitaId`). El panel pinta liberados y recuperados y cada oferta se abre a la derecha. Ajustes guarda el tema en el navegador y `POST /api/demo/reinicio` vuelve a cargar el paquete y el reloj de las 12:00. Bajo 860 px las columnas se apilan y la página se desplaza.

No se instaló nada. No se publicó ni se desplegó.

Se ejecutó:

```
npm test
```

Vitest v5.1.2. 6 archivos, 40 pruebas, todas pasaron. Duración 162 ms. Código de salida 0. La prueba nueva comprueba `origenCitaId` al aceptar y que el reinicio deja CIT-0068 confirmada, 51 citas el 17 y el panel en cero.

```
npm run typecheck
```

`tsc --noEmit`. Sin errores. Código de salida 0.

```
npm run build
```

Vite v8.4.4. Salió `dist/index.html`, `dist/assets/index-n170ynBM.css` (10.97 kB) y `dist/assets/index-B0YiI6vi.js` (246.22 kB). Código de salida 0.

En el navegador, `http://localhost:5173/`: el acceso tiene tinte azul y verde y el tema oscuro. Como secretaria, Cancelar abre el cuadro y Volver deja CIT-0068 confirmada; Confirmar la cancela. Con el reloj en 2026-12-17 09:00, un segundo Acepta muestra el cuadro «La oferta ya fue respondida». Al refrescar, PAC-200 queda «Recuperada en CIT-0154» y ya no ofrece Acepta, Rechaza ni No contesta. PAC-022 en CIT-0154 dice «Recuperada de CIT-0068». Como jefa, el panel muestra 1 liberado y 1 recuperado, la oferta se pulsa y el detalle sale a la derecha, sin botones de la agenda. Ajustes cambia a oscuro y «Reiniciar demo» vuelve al paquete: reloj 2026-12-16 12:00, panel en cero y CIT-0068 confirmada. Se miró el encuadre en 1920, 1024, 768 y 390 px: en 768 y 390 las columnas se apilan y la lista sigue visible. La demo quedó reiniciada.

## 2026-12-17 — Carga, error, foco y escucha local

La pantalla separa cargando, vacío y error en la agenda, el panel, la persona siguiente y los recordatorios. Al pedir otro día la lista anterior no se muestra como si fuera la nueva. Un fetch caído dice «No se pudo conectar con el servidor.» y un cuerpo que no es JSON dice «La respuesta no se pudo leer.» El texto que ya viene en el JSON de la API se conserva. Mientras una acción confirmada sigue en curso, Confirmar queda deshabilitado y el cuadro sigue abierto.

El proceso escribe el log de acceso con método, ruta, estado y duración, sin cuerpo. La lectura del cuerpo se corta en el mismo tope de la API: lo que se pasa responde 400 con `{"error":"Cuerpo inválido"}` y no se lee el resto. `npm start` escucha solo en `127.0.0.1`. El timeout de 10 segundos se mantiene.

El cuadro de error es `alertdialog` y el de confirmación sigue siendo `dialog`. Los dos describen el motivo. El foco se queda dentro y, al cerrar, vuelve al control que lo abrió. Los paginadores de citas y de ofertas conservan «Anterior» y «Siguiente» y se distinguen por el nombre accesible. Ajustes es un grupo con nombre, no un cuadro modal. No se cambiaron colores. Esta entrega no trae ESLint ni Prettier: la comprobación estática es `npm run typecheck`.

No se instaló nada. No se publicó ni se desplegó. No se editó `data/01_no_show/`. No se agregaron CHECK, índices, OpenAPI, CI, Docker, Playwright ni login.

Se ejecutó:

```
npm test
```

Vitest v5.1.2. 8 archivos, 48 pruebas, todas pasaron. Duración 208 ms. Código de salida 0. Las pruebas nuevas cubren el fallo de red y el cuerpo que no es JSON en español, el texto de error que ya trae el JSON, la escucha en `127.0.0.1`, el log sin la consulta y el corte del cuerpo por encima del tope.

```
npm run typecheck
```

`tsc --noEmit`. Sin errores. Código de salida 0.

```
npm run build
```

Vite v8.4.4. Salió `dist/index.html`, `dist/assets/index-n170ynBM.css` (10.97 kB) y `dist/assets/index-DXPl_MHF.js` (249.57 kB). Código de salida 0. La hoja de estilo no cambió de nombre: no se tocaron colores.

`npm start` escribió `Escuchando en 127.0.0.1:3000`. El log de esa corrida tiene la forma `GET /api/panel 200 2ms` y `PUT /api/reloj 400 1ms`: método, ruta, estado y duración, sin cuerpo.

En el navegador, `http://localhost:5173/`, con la API en marcha. Al pasar al 18 de diciembre, mientras la agenda seguía en curso, el día quedaba pulsado, la lista decía «Cargando la agenda.», tenía 0 filas y no mostraba las citas del día anterior. Con la agenda caída, la lista decía «No se pudo cargar la agenda.» y no «Ninguna cita coincide.» ni «Cargando la agenda.»; el cuadro era `alertdialog` con «No se pudo conectar con el servidor.». Pulsar el 18 y cerrar con Escape devolvió el foco a «18 de diciembre». Una búsqueda sin coincidencias, con la agenda cargada, sí dice «Ninguna cita coincide.». Con el reloj inválido el cuadro describe «Cuerpo inválido»; Tab y Shift+Tab se quedan en Entendido y Escape devuelve el foco a Fijar. Al fallar los recordatorios se lee «No se pudieron cargar los recordatorios.», no «No hay recordatorios a esta hora.». Al cancelar CIT-0068 con la petición retenida, Confirmar estaba deshabilitado y el cuadro seguía abierto; al terminar, la cita quedó cancelada y el cuadro se cerró. La persona siguiente era PAC-022. Al fallar esa búsqueda se lee «No se pudo buscar a quién ofrecer el cupo.» y no «Buscando a quién ofrecer el cupo.». Como jefa, el panel caído dice «No se pudo cargar el panel.» y no «Cargando el panel.». Con el panel cargado y «Todos», los dos paginadores se llaman «Página anterior de citas» y «Página anterior de ofertas» (el texto visible sigue siendo Anterior y Siguiente); había 51 citas. Ajustes es un grupo de nombre «Ajustes» y no un `dialog`. Esa base en memoria quedó con CIT-0068 cancelada y seis rechazos. El paquete no se modificó. Las horas de trabajo todavía no se cierran.

## 2026-12-17 — Nombre NO-SHOW y documentos antes de publicar

Decisión: no se dockeriza. El arranque local sigue siendo Node 24. La URL, si hay un sí después de publicar el repositorio, es un proceso Node en Render, no una imagen. Fly.io no se prepara ahora. Quien postula publica el repositorio; el hosting se evalúa después.

La pantalla ya se titulaba NO-SHOW en el acceso y en `index.html`. El enunciado, el plan, las directrices, la estructura, el stack, el diagrama, `AGENTS.md` y el README decían el caso de otra forma o hablaban como si la pantalla, el stack o Playwright siguieran abiertos. Quedó escrito que el problema se llama No-show y la herramienta se titula NO-SHOW. El stack queda cerrado, no propuesto. Playwright no entra. No hay Dockerfile. El proceso local escucha en `127.0.0.1`; escuchar en la interfaz de un hosting es parte del despliegue y no está hecho. El `tsconfig` ya incluye DOM y JSX. El nombre del paquete pasa de `cupos` a `no-show`.

No se reescribió la historia de esta bitácora. `docs/arquitectura/arquitectura.pdf` se imprimió de nuevo desde el HTML con Chrome headless: una hoja A4 apaisada, 126546 bytes, cabecera `%PDF-1.4`. Muestra el diagrama, los seis estados y el texto de las cajas y los flujos. No se publicó ni se desplegó. No se ejecutó `npm test` ni `npm run typecheck` en este paso: el cambio es de documentación, del nombre del paquete y de esa impresión.

## 2026-12-17 — Escucha para Render

Sin `HOST`, `npm start` sigue en `127.0.0.1`. Con `HOST=0.0.0.0` el mismo proceso acepta la visita del hosting. Otro valor se rechaza. En Render el servicio usa Node 24.24.0, `HOST=0.0.0.0` y el build `npm install --include=dev && npm run build`, porque Vite está en las dependencias de desarrollo. El arranque es `npm start`. Render asigna `PORT`. No se creó el servicio. No hay Dockerfile.

Se ejecutó:

```
npm test
```

Vitest v5.1.2. 8 archivos, 50 pruebas, todas pasaron. Duración 197 ms. Código de salida 0. Una prueba nueva comprueba `0.0.0.0` y otra rechaza un host distinto.

```
npm run typecheck
```

La primera corrida falló: el ambiente de Node solo declaraba `PORT`. Se agregó `HOST` y `tsc --noEmit` terminó sin errores. Código de salida 0.

## 2026-12-17 — Demo pública

El servicio de Render ya existía. El commit en línea es `e5b6010`. La dirección es https://no-show-72y1.onrender.com. El log del servicio usa Node 24.24.0, el build `npm install --include=dev && npm run build` y `npm start`, y dice `Escuchando en 0.0.0.0:10000` antes de quedar en vivo. No hay Dockerfile. No se instaló nada. El rate limit se volvió a mirar y sigue fuera. Las horas no se cierran. El README, el plan, el stack, la estructura, el enunciado y `AGENTS.md` dejan de tratar la publicación y la URL como un paso pendiente.

Se ejecutó, contra la URL pública:

```
curl -sS -D - --max-time 60 https://no-show-72y1.onrender.com/
```

HTTP/2 200. `content-type: text/html`. Título NO-SHOW. Cabecera `content-security-policy: default-src 'self'`.

```
curl -sS --max-time 30 https://no-show-72y1.onrender.com/api/reloj
```

`{"en":"2026-12-16 12:00"}`.

```
curl -sS --max-time 30 "https://no-show-72y1.onrender.com/api/agenda?fecha=2026-12-16"
```

51 citas. Centro Médico Aurora Providencia (ficticio).

En el navegador, la misma dirección mostró el acceso: título NO-SHOW, «Cupos que no se pierden. Datos ficticios.», perfiles Secretaria y Jefa, y Entrar deshabilitado hasta escribir usuario y contraseña. No se entró a la agenda en esa visita.

No se ejecutó `npm test` ni `npm run typecheck` en este paso: el cambio es de documentación.

## 2026-12-17 — Horas de trabajo

Quedan en 8,5. No son las 48 horas de los dos días de calendario. Se midieron los mensajes de los chats, en hora de Chile, y se descontó cada silencio de más de media hora. Los commits caen en los mismos tramos.

El 16 de diciembre: 12:18–14:08, 14:09–14:46, 15:38–16:41, 17:12–17:26 y 17:48–19:35. El hueco de 14:46 a 15:38 no entra. El 17 de diciembre: 14:49–17:45. La suma es 8 horas 27 minutos, anotada como 8,5. Si se cuenta también la lectura del resumen entre 16:41 y 17:12, llega a 9. El correo esperaba unas 4 a 6 horas; el número registrado es el de estos tramos.

No se ejecutó `npm test` ni `npm run typecheck` en este paso: el cambio es de documentación.
