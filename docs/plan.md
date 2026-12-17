# Plan de implementación — caso 1

Estado: **incremento 5 cerrado en local**. Las decisiones de reglas, módulos, pruebas y seguridad quedan cerradas abajo. El README ya se contrastó con el correo. Publicar el repositorio y desplegar siguen pidiendo un sí aparte.

## Objetivo y alcance

Entregar una aplicación con interfaz y API que cumpla las reglas R1–R7 y los criterios CA1–CA5, con pruebas, y que además incluya los cuatro puntos que suman. El README final se redacta desde `docs/proceso.md`.

La entrega no lleva nombre, correo ni otros datos identificables. Los datos del paquete siguen siendo ficticios y de solo lectura.

### Obligatorio, primero

- Agenda del día por profesional y box, con el estado de cada cita.
- Transiciones legales y rechazo de las demás.
- Al cancelar, liberar el cupo solo si faltan 60 minutos o más. `no_asistio` no libera.
- Siguiente persona de la lista, con el motivo, incluyendo a quién se saltó y por qué.
- Registrar aceptó, rechazó o no contestó. El registro no se edita ni se borra. Al rechazar o no contestar, la oferta pasa a la siguiente.
- Marca de riesgo de inasistencia a la fecha de referencia.
- Al aceptar, el cupo queda recuperado: nueva cita en el mismo box, profesional y hora, sin pisar otra cita activa.
- Pruebas de las transiciones y de la regla de la lista, usando `ejemplos_aceptacion.json` como oráculo.
- README: cómo ejecutar, decisiones, qué quedó fuera y cómo se usó y validó la IA.

### Suma, en la misma entrega

Se incluyen los cuatro. El de los códigos entra en el modelo desde el primer incremento, porque cambiar la identidad de la especialidad después obliga a rehacer pruebas.

- Panel de la jefa: cupos liberados, cupos recuperados e historial de ofertas.
- Recordatorios priorizados por riesgo de inasistencia, entre las citas que todavía no ocurren.
- Modelo apoyado en los códigos oficiales N°231 (especialidad, tipo de consulta, tipo de identificador, región y comuna), mostrando el valor oficial de la lista.
- URL desplegada, después de que la solución funcione en local. El enlace que se entrega sí o sí es el del repositorio público. La URL es un punto que suma y se intenta cuando el producto ya está listo.

### Plus, con costura y sin construirlo ahora

Si al final sobra tiempo se puede agregar sin cambiar las reglas:

- Bitácora de cada cambio de estado de una cita, además del historial de ofertas. La función de transición devuelve el evento; persistirlo es el plus.
- Una prueba con 5.000 filas de espera que compruebe el mismo orden. La respuesta para el Build Day se escribe en el README aunque la prueba no se ejecute.
- Filtro por centro. Las citas del paquete son de CEN-01; elegir el día sí entra en la pantalla de la secretaria, porque la demo usa el 16, el 17 y el 18.

### Fuera del producto, también con tiempo de sobra

El enunciado los deja fuera. No son un plus:

- Login real, con usuarios y claves comprobadas. La pantalla tiene un acceso visual: cualquier usuario y contraseña, y el perfil elige secretaria o jefa. No hay autenticación.
- Envío real de llamadas o mensajes. El recordatorio es una lista, no un SMS.
- Integración con la ficha clínica.
- Datos reales de pacientes.

## Supuestos de reglas

1. El reloj de la aplicación parte en **2026-12-16 12:00**. La demo puede adelantarlo. La hora real de la máquina no decide si un cupo se libera.
2. Estados persistidos: `agendada`, `confirmada`, `llego`, `atendida`, `cancelada`, `no_asistio`.
3. Transiciones permitidas, lectura literal de R1:
   - `agendada` → `confirmada`, `cancelada`, `no_asistio`
   - `confirmada` → `llego`, `cancelada`, `no_asistio`
   - `llego` → `atendida`
   - Cualquier otra, rechazada. Llegar desde `agendada` exige pasar antes por `confirmada`.
4. Un cupo se libera si la cancelación ocurre 60 minutos o más antes del inicio. A las 09:00 para una cita de las 10:00, se libera. A las 09:30, no (CA3).
5. Las cinco citas que ya vienen `cancelada` no generan oferta al cargar.
6. Orden de la lista: rango de prioridad (Alta, luego Media, luego Baja), después `fecha_ingreso` más antigua, después `paciente_id` ascendente.
7. Elegible: mismo `especialidad_codigo`, mismo centro y sin otra cita activa que se solape con el cupo. Activa: `agendada`, `confirmada` o `llego`.
8. Respuestas de oferta: `acepta`, `rechaza`, `no_contesta`. CA2 espera dos ofertas registradas: la de PAC-022 que rechaza y la siguiente, a PAC-014.
9. Cupo liberado: cancelación que cumple R2. Cupo recuperado: oferta aceptada.
10. Riesgo: dos o más `no_asistio` con fecha entre el 17-09-2026 y el 16-12-2026, inclusive. El historial no trae hora. PAC-052 debe dar riesgo. PAC-028, PAC-042 y PAC-173 no.
11. La agenda se trata como CEN-01. Un cupo de esa agenda no se ofrece a CEN-02.

## Stack

Queda cerrado: **TypeScript en un solo repositorio** y un solo proceso Node 24. El detalle de por qué se mantuvo está en `docs/arquitectura/stack.md`.

- Dominio en funciones puras, sin framework. Ahí viven estados, orden, riesgo y ofertas.
- Pruebas con Vitest, leyendo `data/01_no_show/ejemplos_aceptacion.json`.
- API HTTP con Hono.
- SQLite con `node:sqlite`, incluido en Node 24. En esta máquina, Node v24.21.0 ya abre una base en memoria. Así el servidor no necesita compilar módulos nativos y el mismo proceso puede desplegarse.
- Interfaz con React y Vite. La pantalla se titula NO-SHOW. Cuando existe `dist/`, la sirve el mismo proceso.
- Las listas N°231 se cargan con su BOM y su separador `;`.

Quedaron descartadas, y no se reabren:

- Python con FastAPI, SQLite y páginas servidas por el mismo proceso. Menos piezas y una interfaz más pobre.
- Next.js en un solo proyecto. El despliegue es directo y la regla de negocio queda más mezclada con la interfaz.

SQLite en lugar de Postgres: el paquete cabe en memoria y no hay otro sistema que integrar.

Las dependencias que nombra este plan ya están instaladas. Otra dependencia pide un sí.

## Incrementos

Cada uno se puede ejecutar y probar solo. No se pasa al siguiente con el anterior en rojo.

### 1. Dominio y pruebas

Objetivo: las reglas, sin interfaz.

- Tipos de cita, oferta, espera y códigos N°231.
- Máquina de estados.
- Liberación del cupo.
- Orden y elegibilidad, con el motivo y los saltos.
- Riesgo a la fecha de referencia.
- Pruebas: CA1–CA5, CIT-0068, CIT-0088, transiciones rechazadas, límite de 60 minutos, PAC-028 / PAC-042 / PAC-173, y prioridad que no se ordene como texto.

Listo cuando `ejemplos_aceptacion.json` y esas pruebas pasan.

### 2. Datos y API

Objetivo: el mismo comportamiento sobre el paquete, por HTTP.

- Cargar los CSV a SQLite sin modificar los archivos de `data/01_no_show`.
- Ofertas solo de inserción.
- Rutas del contrato HTTP de este plan.
- La hora viaja en `en` o en el reloj de la aplicación. El dominio no llama a `Date.now()`.
- SQL parametrizado, validación por lista, cuerpo acotado, errores sin stack, cabeceras mínimas y sin CORS.
- Pruebas de API para CA3 y CA4: cancelar tarde no ofrece; desde `atendida` no se pasa a `no_asistio`. Un cuerpo inválido responde 400.

### 3. Interfaz de la secretaria

Objetivo: operar el día.

- Agenda por profesional y box, en el idioma y la jerarquía visual de `docs/directrices.md`.
- Acciones solo para transiciones legales. Confirmar se ofrece antes de marcar llegada.
- Si el cupo se libera, la siguiente persona y el motivo, con los saltos.
- Registrar la respuesta y ver la siguiente oferta.
- Marca de riesgo en la agenda del 16-12, incluida PAC-052.
- Elegir el día entre el 16, el 17 y el 18 de diciembre de 2026.
- Control del reloj de la demo, partiendo en la fecha de referencia. La ventana de riesgo no se mueve con ese reloj: sigue anclada al 16-12-2026.
- Acceso visual: usuario, contraseña y perfil. No comprueba la clave. Cada perfil abre su pantalla.

### 4. Lo que suma, dentro del producto

Objetivo: panel, recordatorios y códigos visibles.

- Panel: cantidad liberada, cantidad recuperada, historial de ofertas.
- Lista de recordatorios: citas futuras de pacientes con riesgo, primero la más próxima.
- Nombres oficiales N°231 en agenda, lista y centros (región y comuna).

Los códigos ya están en el dominio desde el incremento 1. Aquí se ven.

### 5. README, repositorio y, si alcanza, la URL

Objetivo: la persona que revisa abre un enlace y entiende la entrega.

- README en español, sin datos identificables: cómo ejecutar, decisiones de este plan, qué quedó fuera, cómo se usó la IA y cómo se validó.
- Respuesta corta a las 5.000 personas: el orden es la consulta indexada, no un sort en la pantalla.
- Hecho en local: el README. La aplicación ya corre en este equipo.
- El enlace de entrega es un repositorio git público. El repositorio local ya existe. Publicarlo lo hace quien postula, con un sí aparte.
- La URL desplegada va después de esa publicación. Si el hosting no queda listo antes del cierre, la entrega sigue siendo válida con el repositorio. No hay Dockerfile.

## Entrega y despliegue

El formulario pide un repositorio, una URL de demo o un ZIP. El camino de esta entrega es el repositorio público. La URL se agrega si el despliegue sale.

Para que desplegar sea posible sin rehacer la aplicación:

- Un solo proceso Node sirve la API y la interfaz ya construida. Sin `HOST`, escucha solo en `127.0.0.1`, en `PORT` o el 3000. Con `HOST=0.0.0.0` acepta la visita del hosting.
- Al arrancar carga los CSV en una base nueva. No hay contraseñas ni servicios externos.
- El disco del hosting gratuito se puede borrar al reiniciar. La demo vuelve a los datos del paquete y el README lo dice.
- El repositorio tiene que ser público. Si es privado, quien revisa no puede abrirlo.
- No hay Dockerfile. Quien revisa en local instala Node 24. La vía en la que no se instala nada es la URL.

Camino previsto, cuando exista el repo público y haya un sí para desplegar: un servicio web en Render conectado a ese repositorio, con Node 24.24.0. Render construye desde el repo y no pide otra base ni una imagen. El servicio define `HOST=0.0.0.0`. El build es `npm install --include=dev && npm run build`, porque Vite está en las dependencias de desarrollo. Render asigna `PORT`. Fly.io no se prepara ahora. Si Render no estuviera disponible, el hosting se vuelve a mirar entonces. Crear el servicio en Render sigue siendo un paso aparte: el código ya puede escucharlo.

## Pruebas

Según `docs/directrices.md`. Vitest en el dominio y en el router. Playwright no entra en la entrega. El recorrido de la pantalla es manual y no reemplaza los CA.

- Dominio en el incremento 1: CA1–CA5, CIT-0068, CIT-0088, transiciones rechazadas, las 09:00 en punto liberan y las 09:30 no, PAC-028 / PAC-042 / PAC-173 sin marca de riesgo, prioridad que no se ordene como texto.
- API y SQLite en memoria en el incremento 2: CA3 y CA4 por HTTP, la oferta nace al responder y la siguiente queda vacía una sola vez, un cuerpo inválido que responde 400.
- Recorrido manual de la pantalla: cancelar CIT-0068 con el reloj en 2026-12-17 08:30, ver a PAC-022, rechazar, ver a PAC-014 y las dos ofertas; abrir el 16-12 y ver el riesgo de PAC-052; la acción `no_asistio` no aparece en una cita `atendida`.

No hay un porcentaje de cobertura como meta. El oráculo es el enunciado y `ejemplos_aceptacion.json`.

## Documentación

- `docs/proceso.md` se actualiza en cada incremento. No se reescribe la historia.
- `docs/plan.md` se actualiza si cambia una decisión.
- El README de la raíz se actualiza en el mismo cambio que altera cómo se ejecuta el proyecto o qué queda entregable. Describe lo que ya corre, no lo que todavía no existe. El incremento 5 lo contrasta con esta bitácora y con el correo antes de publicar.

## Operaciones que piden un sí

- Instalar dependencias al empezar, si este plan se aprueba.
- Crear el repositorio git y publicarlo. El enlace público es la entrega; se hace cuando la aplicación corre en local.
- Desplegar a Render, u otro hosting, y crear la URL. Es el punto que suma y va después del repositorio.
- Cualquier dependencia distinta de las de este plan.

## Riesgos

- R1 leído de forma literal puede sentirse rígido en la demo. La interfaz tiene que mostrar «confirmar» antes de «llegó». Si el enunciado oculto acepta `agendada` → `llego`, se agrega esa arista y una prueba; no se cambia el resto.
- CA2 no dice el texto de la segunda oferta, solo que hay dos y que la siguiente es PAC-014. La prueba afirma eso y no un texto inventado.
- Mezclar el nombre «Salud mental» con el código 48. Toda comparación de especialidad usa el código.
- Un README que diga «usé IA» sin decir qué se corrigió. La bitácora existe para evitarlo.
- Ampliar el alcance con login, mensajes o ficha clínica. Esos tres no entran.
- Tratar Playwright o una capa hexagonal como si subieran el puntaje. Las directrices los dejan fuera.

## Decisiones cerradas en la auditoría

Estas quedan fijas para implementar. Reabrir una exige anotarla en `docs/proceso.md` y cambiar este archivo.

1. Módulos de producción: `src/domain`, `src/api`, `src/db`, `src/web`. El dominio no importa a los otros tres. El mapa del repositorio está en `docs/estructura.md`.
2. Identificadores en inglés. Textos de la interfaz y el README en español.
3. Transiciones literales de R1. Llegar exige haber pasado por `confirmada`.
4. A las 09:00 de una cita de las 10:00 el cupo se libera. A las 09:30 no.
5. Ver a quién ofrecer no escribe una fila. La fila nace al registrar la respuesta. Si la respuesta es `rechaza` o `no_contesta`, en ese mismo paso se inserta la oferta siguiente con respuesta vacía. CA2 queda así en dos filas. Esa respuesta vacía se completa una sola vez. Una respuesta ya escrita no se cambia ni se borra. Si nadie es elegible, el cupo queda liberado y sin recuperar.
6. Aceptar crea la cita nueva en estado `confirmada`, en el mismo profesional, box y hora. La cita cancelada sigue `cancelada` y no ocupa el box.
7. Hay una sola persona operando. No hay bloqueo entre dos secretarias.
8. Riesgo: `no_asistio` del historial más las citas de la agenda ya marcadas `no_asistio`, con fecha entre el 17-09-2026 y el 16-12-2026 inclusive.
9. Recordatorio: citas futuras en `agendada` o `confirmada` de pacientes con riesgo, primero la hora más próxima y después `paciente_id`.
10. El panel cuenta liberados y recuperados por separado. Un cupo recuperado sigue contando como liberado. El historial lista todas las ofertas.
11. Respuestas HTTP: 400 cuerpo inválido, 404 cita u oferta desconocida, 409 transición ilegal, oferta ya respondida o persona no elegible. El 500 no lleva stack. El JSON de error es `{ "error": "..." }`.
12. La UI se llama NO-SHOW. Tipografía del sistema, fondo claro u oscuro, azul para la acción de la cita, verde para aceptar el cupo, y texto en cada estado. El acceso pide usuario y contraseña y no los comprueba: el perfil abre la pantalla de la secretaria o la de la jefa. Cada acción pide confirmación. Si el servidor la rechaza, el aviso sale en un cuadro. Aceptar un cupo crea una cita nueva y la liga a la cancelada; esa oferta ya no se responde. Ajustes cambia el tema y reinicia la demo al paquete y al reloj de las 12:00. La agenda cabe en el alto de la ventana en escritorio; un profesional se ve junto y el día completo se pagina de a 10. En tablet y teléfono las columnas se apilan. Un icono explica profesional, recordatorio, riesgo, reloj, liberado, recuperado y oferta.
13. Seguridad del incremento 2: SQL parametrizado, validación por lista, límite de cuerpo, cabeceras mínimas, sin CORS, sin `.env` ni base generada en git, log sin cuerpo.
14. Playwright, Testing Library, Zod, rate limit y bitácora general de estados quedan fuera de la construcción inicial. El rate limit se reconsidera solo al desplegar.

## Contrato HTTP mínimo

La hora de la operación viaja como `en` con el formato `AAAA-MM-DD HH:mm`. Si no viene, se usa el reloj de la demo.

| Método y ruta | Uso |
| --- | --- |
| `GET /api/agenda?fecha=2026-12-16` | Citas del día con profesional, box, estado, código N°231, nombre oficial, marca de riesgo y `origenCitaId` cuando la cita nació de un cupo recuperado. Incluye el centro con región y comuna oficiales. |
| `POST /api/citas/:id/transiciones` | Cuerpo `{ "estado", "en" }`. Aplica R1 y, si cancela, R2. |
| `GET /api/citas/:id/siguiente?en=` | Siguiente persona elegible, motivo y a quién se saltó. Si el salto es de otro centro, trae su comuna y región. Vacío si el cupo no está liberado o no hay elegibles. |
| `POST /api/ofertas` | Cuerpo `{ "citaId", "pacienteId", "respuesta", "en" }`. `respuesta` es `acepta`, `rechaza` o `no_contesta`. |
| `GET /api/panel` | Totales de liberados y recuperados, más el historial de ofertas. Cada oferta trae la hora de la cita y, si fue aceptada, el id de la cita recuperada. |
| `POST /api/demo/reinicio` | Vuelve a cargar el paquete y deja el reloj en 2026-12-16 12:00. |
| `GET /api/recordatorios?en=` | Lista priorizada de recordatorios. |
| `GET /api/reloj` y `PUT /api/reloj` | Leer y mover el reloj de la demo. |

## Qué cambió la auditoría

- SQLite sigue en `node:sqlite`, ahora también porque el dominio y las pruebas no deben depender de un módulo nativo.
- El plan anterior no decía el código HTTP ni cuándo una oferta se cierra. Eso ya no queda a criterio de quien implemente.
- Playwright deja de ser una opción abierta. No entra en la entrega ni queda como plus.
- Los controles de seguridad entran en el incremento 2, no como un capítulo aparte después.
- La interfaz deja de decir solo «simple». Quedan fijados tipo, color, estados con texto y escritorio.

## Lo que sigue abierto

El README ya se contrastó con el correo y con esta bitácora. La pantalla se titula NO-SHOW. Publicar el repositorio y dejar la URL siguen pidiendo un sí aparte. No hay imagen Docker.

Sigue haciendo falta un sí aparte para:

- Publicar el repositorio. La aplicación ya corre en local con la pantalla.
- Crear el servicio en Render, con Node 24, sin Dockerfile, y con `HOST=0.0.0.0`. El código ya acepta esa variable.
