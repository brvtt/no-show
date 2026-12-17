# Instrucciones para agentes

Este archivo es la entrada. El detalle vive en `docs/` y manda sobre este resumen si hay una diferencia.

## Qué es este repositorio

Caso 1 del desafío de Talento UC CHRISTUS: agenda ambulatoria para que una secretaria no pierda cupos. La pantalla se titula NO-SHOW. Los datos de `data/01_no_show/` son ficticios y no se editan. El dominio, la API, la pantalla de la secretaria y el panel de la jefa ya están escritos. El repositorio público y la demo https://no-show-72y1.onrender.com ya están publicados. No hay Dockerfile.

## Leer antes de cambiar código

1. `docs/plan.md` — alcance, reglas cerradas, contrato HTTP e incrementos. Si choca con `docs/arquitectura/stack.md` en una regla, manda el plan. El stack validado está en esa página.
2. `docs/directrices.md` — idioma, arquitectura, pruebas, interfaz y seguridad.
3. `docs/estructura.md` — dónde va cada archivo.
4. `docs/caso-1-no-show.md` — enunciado y contraste con el paquete.
5. `docs/proceso.md` — decisiones ya tomadas y cómo se usó la IA. Agregar una entrada al cerrar cada incremento.

## Cómo trabajar

- El hilo principal lleva el objetivo. Delega exploración y tareas acotadas. No reabras el caso ni el stack.
- La referencia de ingeniería es la edición local de solo lectura AI-SEF 1.0.0. No se modifica desde este repositorio y no se lee `archive/`.
- El incremento 5 está cerrado: el README se contrastó con el correo, el repositorio está publicado y la demo corre en https://no-show-72y1.onrender.com. Instalar solo las dependencias que nombra `docs/plan.md`; cualquier otra pide un sí. `react-dom`, sus tipos y `@vitejs/plugin-react` ya se instalaron para la pantalla.
- No crees otro servicio, no cambies el hosting y no vuelvas a desplegar sin un sí.
- Identificadores y pruebas en inglés. Interfaz, README y mensajes de commit en español. El tipo del commit queda en inglés (`docs`, `feat`, `fix`, `test`).
- No pongas nombre, correo ni usuario en el código, el README ni `package.json`.
- Una verificación se declara hecha solo si el comando se ejecutó y se vio el resultado. Anótalo en `docs/proceso.md`.
- En el mismo cambio, revisa qué documentación afecta y actualízala. El README describe lo que ya se puede ejecutar. No dejes esa actualización para un commit posterior. No reescribas la historia de `docs/proceso.md`.

## Límites

Playwright, Docker, login real, mensajes reales, ficha clínica y una capa hexagonal no entran. El arranque local es Node 24. El acceso de la pantalla no comprueba usuario ni clave. El paquete de datos no se reformatea.
