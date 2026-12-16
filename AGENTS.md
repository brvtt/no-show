# Instrucciones para agentes

Este archivo es la entrada. El detalle vive en `docs/` y manda sobre este resumen si hay una diferencia.

## Qué es este repositorio

Caso 1 del desafío de Talento UC CHRISTUS: agenda ambulatoria para que una secretaria no pierda cupos. Los datos de `data/01_no_show/` son ficticios y no se editan. El dominio del incremento 1 ya está escrito. La API y la pantalla todavía no.

## Leer antes de cambiar código

1. `docs/plan.md` — alcance, reglas cerradas, contrato HTTP e incrementos. Si choca con `docs/arquitectura/stack.md` en una regla, manda el plan. El stack validado está en esa página.
2. `docs/directrices.md` — idioma, arquitectura, pruebas, interfaz y seguridad.
3. `docs/estructura.md` — dónde va cada archivo.
4. `docs/caso-1-no-show.md` — enunciado y contraste con el paquete.
5. `docs/proceso.md` — decisiones ya tomadas y cómo se usó la IA. Agregar una entrada al cerrar cada incremento.

## Cómo trabajar

- El hilo principal lleva el objetivo. Delega exploración y tareas acotadas. No reabras el caso ni el stack.
- El incremento 1 está cerrado: `src/domain` y las pruebas Vitest. El siguiente, cuando se retome el plan, es datos y API. Instalar solo las dependencias que nombra `docs/plan.md`; cualquier otra pide un sí.
- No publiques el repositorio ni despliegues. Eso pide un sí aparte.
- Identificadores y pruebas en inglés. Interfaz, README y mensajes de commit en español. El tipo del commit queda en inglés (`docs`, `feat`, `fix`, `test`).
- No pongas nombre, correo ni usuario en el código, el README ni `package.json`.
- Una verificación se declara hecha solo si el comando se ejecutó y se vio el resultado. Anótalo en `docs/proceso.md`.

## Límites

Playwright, login real, mensajes reales, ficha clínica y una capa hexagonal no entran. El paquete de datos no se reformatea.
