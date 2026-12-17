# NO-SHOW

Cupos que no se pierden: agenda ambulatoria para que una secretaria no pierda un cupo cuando alguien cancela con tiempo. Es el caso 1 del desafío técnico de Talento UC CHRISTUS. El enunciado llama al problema No-show; la herramienta se titula NO-SHOW. Los datos de `data/01_no_show/` son ficticios y no se modifican.

Hoy corren las reglas, la API, la pantalla de la secretaria, el panel de la jefa, los recordatorios y los nombres oficiales N°231. La demo pública está en https://no-show-72y1.onrender.com.

## Qué pide el desafío y qué hay aquí

El correo pide elegir un problema, usar el paquete ficticio y entregar un repositorio, una URL o un ZIP de hasta 50 MB, con un README que diga las decisiones y cómo se usó la IA. La revisión es ciega: esta entrega no lleva nombre ni correo. El plazo es el 22 de diciembre de 2026 a las 23:59, hora de Chile.

| Pedido | Estado |
| --- | --- |
| Reglas de la cita, del cupo, de la lista y del riesgo, con pruebas | Hecho en `src/domain` |
| API sobre el paquete, sin modificar los CSV | Hecho. `npm start` levanta el proceso |
| Pantalla para operar el día | Hecho. `npm run dev` la abre en el navegador |
| Panel, recordatorios visibles y nombres oficiales N°231 | Hecho. La jefa ve el panel. La agenda muestra el nombre oficial, no la etiqueta del paquete |
| Repositorio público o URL | Hecho. La demo pública está en https://no-show-72y1.onrender.com |

El detalle de las reglas está en `docs/plan.md`. El enunciado está en `docs/caso-1-no-show.md`.

## Cómo ejecutarlo

Hace falta Node 24. `package.json` lo declara en `engines`. En esta máquina se usó Node v24.21.0.

```bash
npm install
npm test
npm run typecheck
npm run build
npm start
```

Eso abre un solo proceso. Sin variable `HOST`, escucha solo en `127.0.0.1`, en el puerto de la variable `PORT` o, si no existe, el 3000. Sirve la pantalla ya construida y la API. Ábrela en `http://127.0.0.1:3000/`. Al arrancar crea una base SQLite en memoria y vuelve a cargar los CSV. No hay contraseñas ni servicios externos. Al cerrar el proceso, la base desaparece y la demo vuelve al paquete. `HOST=0.0.0.0` hace que el mismo proceso acepte la visita desde fuera. Otro valor de `HOST` se rechaza.

La demo pública está en https://no-show-72y1.onrender.com y abre la misma pantalla sin instalar nada. El plan gratuito se apaga si nadie entra durante un rato; la visita siguiente espera el nuevo arranque. Cada arranque vuelve al paquete y al reloj de las 12:00.

Para cambiar la pantalla mientras se desarrolla hacen falta dos procesos: `npm start` y, en otra terminal, `npm run dev`. Esa segunda dirección es `http://localhost:5173/`. Ahí hay que usar `localhost`, no `127.0.0.1`. `dist/` y `node_modules/` no van en el repositorio: quien revisa los genera con los comandos de arriba.

El reloj de la demo parte en `2026-12-16 12:00`. No es la hora del computador. La ventana de riesgo no se mueve con ese reloj: sigue del 17-09-2026 al 16-12-2026.

Comprobación rápida:

En el acceso, cualquier usuario y contraseña sirven. El perfil elige la pantalla y no se comprueba la clave. Ahí también se elige tema claro u oscuro. Cada acción pide confirmación y, si el servidor la rechaza, el aviso sale en un cuadro. En Ajustes está «Reiniciar demo», que vuelve al paquete y al reloj de las 12:00. Como secretaria, el 16 de diciembre y el profesional 01 muestran a PAC-052 con «Riesgo de inasistencia» y la especialidad Cardiología. El código 48 se lee «Psiquiatría Adulto». El centro dice Providencia, Metropolitana de Santiago. Los recordatorios salen con la cita más próxima primero. Un profesional se ve junto; «Todos» pagina el día de a 10. Cerrar sesión y entrar como jefa muestra los cupos liberados, los recuperados y el historial de ofertas, sin botones para cambiar la agenda. Una cita atendida no ofrece «No asistió». El 17, con el reloj en `2026-12-17 09:00`, cancelar CIT-0068 libera el cupo y la primera persona es PAC-022. PAC-070 aparece saltado por otro centro, en Ñuñoa.

La API, sin pantalla:

```bash
curl "http://127.0.0.1:3000/api/agenda?fecha=2026-12-16"
```

Pedir `no_asistio` para una cita `atendida` responde 409.

## Decisiones que ya rigen

- Un solo proceso Node. Las reglas viven en el dominio y reciben la hora; no llaman a `Date.now()`.
- La API valida el cuerpo y guarda el resultado. No vuelve a calcular la prioridad ni la transición.
- Cancelar libera el cupo solo si faltan 60 minutos o más. `no_asistio` no libera. Las cinco cancelaciones que ya venían en el archivo no liberan al cargar.
- Mirar a la siguiente persona no escribe. La oferta nace al anotar la respuesta. Si rechaza o no contesta, la siguiente queda con la respuesta vacía y esa respuesta se completa una sola vez. Una respuesta escrita no se cambia ni se borra.
- Aceptar crea una cita nueva en `confirmada`, con el mismo profesional, box y hora.
- El orden de la lista es Alta, Media, Baja, luego la fecha de ingreso y el paciente. No es el orden alfabético: Baja iría antes que Media.
- Con 5.000 personas, un índice por especialidad y centro reduce el conjunto y el dominio ordena ese subconjunto con el mismo criterio. No es un ordenamiento en la pantalla ni un `ORDER BY` que decida la prioridad clínica.
- El acceso es visual. No hay usuarios ni claves que comprobar. Secretaria y jefa abren pantallas distintas.

## Qué quedó fuera

Login real, mensajes reales, ficha clínica, cifrado de la base local, WAF, HIPAA, rate limit, Playwright, Docker, TLS en el proceso y una base que sobreviva al reinicio. En local el proceso escucha solo en el equipo. La pantalla pide usuario y contraseña, pero cualquier valor entra: el perfil solo elige la vista. No hay Dockerfile: quien revisa en local usa Node 24. La demo pública es este mismo proceso en Render, con `HOST=0.0.0.0`, en https://no-show-72y1.onrender.com. El HTTPS de esa dirección lo termina Render.

Esto es un prototipo. Los datos son ficticios con forma clínica y hay que reevaluar esos controles antes de cualquier dato real.

## Cómo se usó la IA

La IA escribió el dominio, la API, la pantalla y esta documentación. No se aceptó el resultado sin ejecutarlo. `npm test` y `npm run typecheck` se corrieron y pasaron. Además se abrió la pantalla: los nombres oficiales, los recordatorios y el panel se contrastaron con la API.

Correcciones que quedaron en la bitácora, no en un diario de prompts: la prioridad no se ordena como texto; el riesgo suma la agenda y no solo el historial; la oferta vacía se completa una sola vez; el stack se mantuvo después de contrastarlo con Python y con Next.js. El detalle está en `docs/proceso.md`. Las horas de trabajo son 8,5. Salen de los chats y los commits del 16 y el 17 de diciembre de 2026, descontando las pausas de más de media hora.
