# Estructura del repositorio

Esta carpeta es el repositorio que se publica. El mapa de abajo es el que se usa al crear archivos. No se abre una segunda carpeta de pruebas, de datos ni de documentación.

## Árbol

```
.
├── README.md                 # cómo ejecutar hoy, decisiones y uso de IA
├── AGENTS.md                 # entrada corta para agentes; el detalle sigue en docs/
├── .gitignore
├── package.json              # dependencias que nombra el plan
├── tsconfig.json
├── vite.config.ts
├── index.html                # entrada de Vite, en la raíz
├── data/
│   └── 01_no_show/           # paquete oficial del desafío; no se edita
│       ├── agenda.csv
│       ├── lista_espera.csv
│       ├── historial_asistencia.csv
│       ├── centros.csv
│       ├── ejemplos_aceptacion.json
│       ├── LEEME.txt
│       ├── CODIGOS_N231.md
│       └── codigos_n231/
├── docs/
│   ├── instrucciones-desafio.md
│   ├── caso-1-no-show.md
│   ├── directrices.md
│   ├── plan.md
│   ├── proceso.md
│   ├── estructura.md
│   └── arquitectura/          # stack elegido, dibujo HTML y PDF
│       ├── stack.md
│       ├── arquitectura.html
│       └── arquitectura.pdf
└── src/
    ├── server.ts             # un proceso: API y, en producción, la interfaz ya construida
    ├── domain/               # reglas puras y sus pruebas
    ├── api/                  # HTTP y sus pruebas
    ├── db/                   # esquema, carga de CSV y consultas
    └── web/                  # pantalla de la secretaria y de la jefa
```

`src/domain`, `src/api`, `src/db`, `src/web` y `src/server.ts` existen. La pantalla muestra el acceso visual, la agenda, el panel y los recordatorios.

## Qué va en cada lugar

| Lugar | Qué es | Qué no va aquí |
| --- | --- | --- |
| `data/01_no_show` | Archivos tal como los entregó el desafío | Código, notas nuestras, bases generadas |
| `docs/` | Caso, plan, directrices y bitácora | La aplicación y el paquete de datos |
| `src/domain` | Estados, orden, riesgo, elegibilidad. Sin framework | HTTP, SQL, React |
| `src/api` | Rutas del contrato y validación del cuerpo | Calcular la regla de nuevo |
| `src/db` | SQLite, carga al arrancar, ofertas de solo inserción | Decidir si una transición es legal |
| `src/web` | Acceso visual titulado NO-SHOW, agenda, panel y recordatorios | Duplicar el orden de la lista. Comprobar usuarios |
| `src/server.ts` | Arranque, `PORT` en `127.0.0.1` o en `0.0.0.0` si `HOST` lo pide, cabeceras, estáticos de `dist/` | Reglas de negocio |

Las pruebas viven junto al código que prueban: `src/domain/cupo-liberation.test.ts` al lado de la regla. No hay una carpeta `tests/` aparte. Vitest las encuentra por el nombre `*.test.ts`.

## Archivos de soporte, cuando existan

- `package.json` declara solo lo que el plan nombra: TypeScript, Vitest, Hono, React y Vite.
- `package-lock.json` se versiona.
- `.env.example` solo si hace falta mostrar `PORT`. El `.env` real no se versiona.
- La base SQLite se crea al arrancar y no se versiona.
- `dist/` es salida de la construcción y no se versiona.

## Nombre y revisión ciega

El README, `package.json` y los comentarios no llevan nombre, correo ni usuario de GitHub. El paquete de datos se versiona porque sin él las pruebas no tienen oráculo.
