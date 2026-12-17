# Caso 1 — No-show: cupos que no se pierden (agenda ambulatoria)

Perfil sugerido: Full-stack.  
Elección del desafío: caso 1. La elección en el sitio no se puede cambiar.

El enunciado llama al problema No-show. La herramienta construida se titula **NO-SHOW** en el acceso, en el título de la página y en el README. Es el mismo caso, no un segundo producto.

## Misión

Construir la herramienta que usa la secretaria de un centro médico para ver la agenda del día, registrar quién llegó y quién no, y ofrecer cada cupo liberado a la persona correcta de la lista de espera.

## El problema

Un centro médico ambulatorio ficticio pierde cerca de 1 de cada 5 horas de consulta por cancelaciones y personas que no llegan. Mientras tanto, la lista de espera de especialistas supera las 6 semanas. Hoy la secretaria llama por teléfono sin un orden claro y no queda registro de a quién se ofreció cada cupo.

## Quién lo usa

- Secretaria de admisión: maneja la agenda y llama a la lista de espera.
- Jefa del centro: quiere saber cuántos cupos se recuperan y por qué se pierden.

## Historias de usuario

- Como secretaria, quiero ver la agenda del día por profesional y box, con el estado de cada cita.
- Como secretaria, quiero registrar que alguien llegó, no asistió o canceló.
- Como secretaria, cuando se libera un cupo, quiero ver a quién ofrecérselo primero y por qué.
- Como secretaria, quiero registrar si la persona aceptó, rechazó o no contestó, y pasar a la siguiente.
- Como jefa del centro, quiero ver cuántos cupos se liberaron, cuántos se recuperaron y el historial de ofertas.

## Reglas de negocio

1. **R1.** Estados de una cita: agendada → confirmada → llegó → atendida. Desde agendada o confirmada se puede pasar a cancelada o a no_asistio. Cualquier otro cambio se rechaza.
2. **R2.** Un cupo queda liberado cuando una cita se cancela y faltan 60 minutos o más para su hora de inicio. Un no_asistio no libera cupo porque la hora ya pasó.
3. **R3.** La lista de espera se ordena por prioridad clínica (Alta, Media, Baja) y, a igual prioridad, por la fecha de ingreso más antigua.
4. **R4.** Solo se puede ofrecer un cupo a quien espera esa misma especialidad en ese mismo centro y no tiene otra cita a esa hora.
5. **R5.** Si la persona rechaza o no contesta, el cupo pasa a la siguiente de la lista. Cada oferta (a quién, cuándo y qué respondió) queda registrada y no se puede borrar.
6. **R6.** Dos citas no pueden ocupar el mismo box a la misma hora.
7. **R7.** Quien tuvo 2 o más no_asistio en los últimos 90 días contados desde la fecha de referencia aparece marcado como «riesgo de inasistencia».

Fecha de referencia del paquete: **16-12-2026 12:00**. Las citas anteriores a esa hora ya ocurrieron.

## Criterios de aceptación

| ID | Dado / cuando / entonces |
| --- | --- |
| CA1 | Dado un cupo de Cardiología liberado, y en espera PAC-014 (Alta, ingreso 01-12), PAC-022 (Alta, ingreso 28-11) y PAC-031 (Media, ingreso 20-11), cuando pido a quién ofrecerlo, entonces aparece primero PAC-022. |
| CA2 | Dada PAC-022 que rechaza la oferta, cuando registro su respuesta, entonces el cupo pasa a PAC-014 y quedan registradas las dos ofertas. |
| CA3 | Dada una cita cancelada 30 minutos antes de su hora, cuando se cancela, entonces el cupo no se ofrece. |
| CA4 | Dada una cita en estado atendida, cuando intento marcarla como no_asistio, entonces el sistema lo rechaza. |
| CA5 | Dada PAC-052 con inasistencias el 05-10 y el 20-11, cuando abro la agenda del 16-12, entonces aparece con la marca de riesgo. |

Los casos con resultado esperado vienen en `ejemplos_aceptacion.json`, para usarlos como pruebas.

## Archivos del paquete

Datos 100 % ficticios.

| Archivo | Contenido |
| --- | --- |
| `agenda.csv` | Unas 150 citas de 3 días: cita_id, fecha_hora, duracion_min, profesional_id, box, especialidad y su código, tipo de consulta, paciente_id, tipo de identificador y estado. |
| `lista_espera.csv` | Unas 40 personas: paciente_id, especialidad y su código, prioridad (Alta/Media/Baja), fecha_ingreso, centro_id. |
| `centros.csv` | Los dos centros ficticios con su código DEIS inventado, región y comuna. |
| `historial_asistencia.csv` | Citas de los últimos 6 meses: paciente_id, fecha, estado final. |
| `ejemplos_aceptacion.json` | Los casos de los criterios de aceptación con su resultado esperado, para usar como pruebas. |
| `CODIGOS_N231.md` | Códigos de la Norma Técnica N°231 del Ministerio de Salud que usa el paquete (especialidad, consulta clínica, tipo de identificador, región, comuna) y copia de esas listas, sin cambios. |
| `LEEME.txt` | Aviso de datos 100 % ficticios, diccionario de columnas y fecha de referencia 16-12-2026. |

## Qué hay que entregar

- Aplicación con interfaz y API (cualquier stack).
- Pruebas de las transiciones de estado y de la regla de la lista de espera.
- README: cómo ejecutar, decisiones, qué quedó fuera y cómo se usó y validó la IA.

Forma de entrega del proceso: repositorio, URL de demo o ZIP de hasta 50 MB, más el README. Se puede actualizar hasta el cierre: 22 de diciembre de 2026, 23:59, hora de Chile. La revisión es ciega: la entrega no lleva nombre, correo ni otros datos que identifiquen a quien postula.

## Suma si alcanza el tiempo

- Panel de la jefa con cupos liberados y recuperados.
- Recordatorios priorizados: a quién recordar primero según su riesgo de inasistencia.
- Usar en el modelo los códigos oficiales de especialidad de la Norma Técnica N°231.
- URL desplegada para probar. Quedó en https://no-show-72y1.onrender.com.

## Fuera de alcance

Publicado con el problema en el sitio:

- Login real. Basta elegir a la secretaria en una lista.
- Envío real de llamadas o mensajes.
- Integración con la ficha clínica.

## Defensa en el Build Day

¿Qué pasaría con la regla de orden si la lista de espera tuviera 5.000 personas?

## Contraste con el paquete `data/01_no_show`

Revisado el 16-12-2026. El paquete trae lo que el enunciado describe. Estos hechos cambian la implementación.

### Lo que coincide

- 153 citas, 3 días (16, 17 y 18-12-2026), 51 por día, todas de 30 minutos. 8 profesionales (`PROF-01` a `PROF-08`) y 8 boxes (`B1` a `B8`). Ningún box ni profesional se pisa en los datos.
- 40 personas en espera, sin duplicados. 2 centros. 396 filas de historial entre el 16-06-2026 y el 15-12-2026.
- CA1 está en los datos: en Cardiología de CEN-01 el orden es PAC-022 (Alta, 28-11), PAC-014 (Alta, 01-12), PAC-031 (Media, 20-11).
- CA5 está en los datos: PAC-052 tiene `no_asistio` el 05-10-2026 y el 20-11-2026, y la cita CIT-0049 el 16-12 a las 14:00, estado `agendada`.
- El ejemplo extra de Cardiología es CIT-0068 (17-12 10:00, confirmada, CEN-01). PAC-070 espera Cardiología con prioridad Alta, pero en CEN-02: no se le ofrece.
- El ejemplo extra de Dermatología es CIT-0088 (17-12 11:00). PAC-060 tiene más prioridad que PAC-061, pero ya tiene CIT-0086 a las 11:00 (Traumatología, otro box). Se salta. La otra cita cuenta aunque sea de otra especialidad.

### Lo que el enunciado no detalla y el paquete sí

- La hora de referencia es **16-12-2026 12:00**, no solo el día. Antes de esa hora hay 48 citas, todas `atendida` o `no_asistio`. Desde las 12:00 hay 105 citas: `confirmada`, `agendada` y 5 `cancelada`.
- La agenda no trae `centro_id`. `LEEME.txt` dice que las citas son de CEN-01. La lista de espera sí trae centro.
- El estado del archivo es `llego`, sin acento. En los datos de hoy no hay ninguna cita en `llego`.
- Las 5 citas ya `cancelada` no traen la hora en que se cancelaron. No se puede saber si liberaron cupo. La liberación se calcula cuando alguien cancela dentro de la aplicación.
- Prioridad no se puede ordenar como texto: alfabéticamente Baja queda antes que Media.
- No hay empates de prioridad y fecha de ingreso en estas 40 filas. Hace falta un desempate estable (`paciente_id`) para la pregunta de las 5.000 personas.
- Hay 10 pacientes con riesgo si la ventana es de 90 días. Hay 3 (PAC-028, PAC-042, PAC-173) que parecerían riesgo si se cuentan todas las inasistencias históricas y no lo son: una queda fuera de la ventana. PAC-042 además está en la lista de espera de Cardiología.
- Los nombres del archivo y el valor oficial N°231 no son iguales. El código sí:

| Código | Nombre en agenda y lista | Valor oficial N°231 |
| --- | --- | --- |
| 3 | Cardiología | Cardiología |
| 12 | Dermatología | Dermatología |
| 18 | Gastroenterología | Gastroenterología Adulto |
| 30 | Medicina interna | Medicina Interna |
| 48 | Salud mental | Psiquiatría Adulto |
| 53 | Traumatología | Traumatología y Ortopedia |

- `CODIGOS_N231.md` dice que usar estos códigos no es obligatorio para entregar y que suma incorporarlos. Las listas oficiales están en `codigos_n231/`: UTF-8 con BOM, separador `;`, columnas `Código;Valor`. Los CSV del desafío usan coma.
- Los códigos DEIS 999001 y 999002 son inventados. Región 13 y comunas 13123 (Providencia) y 13120 (Ñuñoa) sí están en la norma.
- `tipo_identificador` 7 es número de historia clínica. `tipo_consulta_codigo` 1 es primera consulta y 2 es seguimiento.
