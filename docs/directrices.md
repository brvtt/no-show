# Directrices para este caso

Documento de trabajo para cualquier chat de este repositorio. Baja al caso 1 las prácticas que sí aportan en una aplicación pequeña, con reglas deterministas, un solo proceso y una pantalla operativa. No es un manual general de ingeniería.

El caso está en `docs/caso-1-no-show.md`. El plan de construcción está en `docs/plan.md`. La memoria de lo que fuimos decidiendo está en `docs/proceso.md`.

Fecha de estas directrices: 16 de diciembre de 2026.

## Cómo usarlas

- Si una directriz y el enunciado chocan, manda el enunciado y los ejemplos de `data/01_no_show`.
- Si una práctica pide más maquinaria de la que el caso usa, no se aplica. La complejidad tiene que pagar un riesgo real de este problema.
- El código nuevo sigue estas reglas aunque un chat nuevo no haya visto la conversación.

## Lo que este caso premia

La rúbrica mira formulación del problema, ingeniería asistida por IA, ingeniería, pruebas y comunicación. Una arquitectura ancha o una suite de navegador no suben ese puntaje si las reglas fallan. Lo que sí se tiene que poder mostrar:

- Las transiciones y el orden de la lista, con pruebas que fallen si la regla cambia.
- Un modelo que usa los códigos de la Norma Técnica N°231.
- Una pantalla clara para la secretaria y un panel para la jefa.
- Un README que diga las decisiones, los límites y cómo se revisó lo que propuso la IA.
- Un borde HTTP que no confía en el cliente.

## Idioma y comentarios

Identificadores, archivos, funciones, tipos y pruebas van en inglés. Es la convención de este proyecto y la que pide la guía de TypeScript de Google para nombres claros y ASCII: [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html).

Los mensajes de commit van en español, porque el historial lo lee quien revisa el desafío. El tipo queda en inglés (`docs`, `feat`, `fix`, `test`, `refactor`), que es el vocabulario de [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). La especificación no exige el idioma de la descripción. La primera línea resume en unas 50–72 caracteres, en infinitivo y sin punto. Si el porqué no cabe ahí, se deja una línea en blanco y un cuerpo corto. Una sola línea alcanza para un cambio chico. Este primer commit lleva cuerpo porque junta el enunciado, los datos, el plan y la estructura.

La interfaz, los mensajes de error que ve una persona y el README van en español. La secretaria y la jefa son las usuarias del caso, y quien revisa lee en español. Los términos del enunciado se muestran como están en los datos: `no_asistio`, prioridades Alta, Media y Baja, y los nombres oficiales N°231.

Un comentario existe solo cuando el código no puede decir el porqué: una invariante, un límite del enunciado o una trampa de los datos. Ejemplo que sí merece comentario: la prioridad no se ordena como texto, porque Baja quedaría antes que Media. Un comentario que repite el nombre de la función no se escribe. Guía de comentarios: [Google developer documentation style guide](https://google.github.io/styleguide/docguide/best_practices.html).

## Arquitectura

Fowler describe presentación, dominio y datos como responsabilidades, y dice que en un programa pequeño pueden ser módulos, no servicios: [PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html). Kent Beck pide gastar la complejidad donde el problema la exige y dejar para después lo que todavía no hace falta. Brooks separa la complejidad del dominio de la que agrega la solución.

Para este caso el corte es un solo proceso y cuatro módulos:

| Módulo | Responsabilidad | No hace |
| --- | --- | --- |
| `domain` | Estados, liberación del cupo, orden, elegibilidad, riesgo. Funciones puras. Reciben la hora; no leen el reloj del sistema. | HTTP, SQL, React |
| `api` | Traduce HTTP al dominio, valida el cuerpo y escribe la respuesta. | Calcular la regla por su cuenta |
| `db` | Esquema, carga de los CSV, consultas parametrizadas, ofertas solo de inserción. | Decidir si una transición es legal |
| `web` | La agenda, el panel y los recordatorios. | Duplicar la regla de orden |

Los tests viven al lado de lo que prueban. No hay capa hexagonal, contenedor de inyección, repositorio genérico, CQRS ni microservicios. Fowler describe el costo de CQRS en [CQRS](https://martinfowler.com/bliki/CQRS.html) y el de partir un sistema que todavía cabe en un proceso en [MicroservicePremium](https://martinfowler.com/bliki/MicroservicePremium.html).

Patrón que sí entra: una tabla explícita de transiciones y una función pura de orden con desempate estable. El comparador tiene que ser puro y transitivo: [Array.prototype.sort](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort). No hace falta una librería de máquinas de estado.

## Forma de programar

- El cambio más pequeño que cumple el criterio. Sin abstracción para un solo uso.
- El dominio no importa framework. Así CA1–CA5 corren sin levantar servidor.
- La hora de la regla es un argumento. En la demo el reloj parte en 2026-12-16 12:00.
- Los códigos N°231 son la identidad de la especialidad. El texto del CSV es una etiqueta de origen, no la clave.
- Errores de negocio con un resultado explícito (`rejected`, motivo). El HTTP los convierte en 409. Una excepción queda para un fallo inesperado.
- Una oferta se inserta. No hay actualización ni borrado de ofertas en el código de la aplicación.
- Dependencias pocas: TypeScript, Vitest, Hono, React y Vite. La validación del borde es código propio sobre listas cerradas. No se agrega un validador genérico para cuatro cuerpos chicos.

## Pruebas

La forma de la suite importa más que un porcentaje. Mike Cohn y Martin Fowler piden muchas pruebas chicas y muy pocas de punta a punta: [Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html). Google pide lo mismo y trata el flake como un fallo de estrategia: [Just Say No to More End-to-End Tests](https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html). Kent C. Dodds pide pruebas parecidas al uso real, sobre todo donde hay integración de piezas, y avisa que el trofeo nació para interfaces, no como receta universal: [Write tests. Not too many. Mostly integration.](https://kentcdodds.com/blog/write-tests).

En este caso la regla es barata de probar abajo. El peso va ahí.

| Nivel | Qué cubre | Herramienta |
| --- | --- | --- |
| Dominio | CA1–CA5, transiciones ilegales, límite de 60 minutos, ventana de 90 días, orden que no sea alfabético, CIT-0068 y CIT-0088 | Vitest, sin red ni disco |
| API y base | Una escritura y una lectura reales: transición rechazada, oferta que queda insertada, agenda que sale de SQLite | Vitest contra `node:sqlite` en memoria y el router de Hono |
| Manual | El recorrido de la secretaria y el de la jefa, en el navegador | Quien desarrolla, con el reloj de la demo |
| Playwright | No entra en esta entrega | No se instala |

El oráculo es el enunciado y `ejemplos_aceptacion.json`, no una copia de la fórmula que acaba de escribirse. Fowler muestra suites con cobertura y sin asserts en [AssertionFreeTesting](https://martinfowler.com/bliki/AssertionFreeTesting.html). El porcentaje de cobertura no es una meta: [TestCoverage](https://martinfowler.com/bliki/TestCoverage.html).

Cada CA es una prueba de regresión fija. Un bug nuevo se reproduce en el nivel más bajo que lo puede nombrar, y esa prueba se queda.

Playwright pide tests aislados, del comportamiento visible y sin dependencias de terceros: [Best practices](https://playwright.dev/docs/best-practices). Eso tiene costo de navegadores y de inestabilidad. Las reglas de este caso no necesitan ese costo. La verificación de la interfaz es un recorrido manual de los flujos del plan.

Vitest corre el dominio y el router con el mismo lenguaje del proyecto: [Why Vitest](https://vitest.dev/guide/why.html). Esta entrega no trae ESLint ni Prettier. La comprobación estática es `npm run typecheck`.

## Interfaz

La herramienta es de trabajo, no una pieza de marca. Apple reserva la decoración para cuando la función es seria y pide gráficos discretos, controles conocidos y comportamiento predecible. Los tres temas que sirven aquí, tomados de la guía archivada, son claridad, deferencia al contenido y profundidad solo para orientar: [UIKit transition themes](https://developer.apple.com/library/archive/documentation/UserExperience/Conceptual/TransitionGuide/index.html). La guía vigente de layout, tipo, color y feedback está en [layout](https://developer.apple.com/design/human-interface-guidelines/layout), [typography](https://developer.apple.com/design/human-interface-guidelines/typography), [color](https://developer.apple.com/design/human-interface-guidelines/color) y [feedback](https://developer.apple.com/design/human-interface-guidelines/feedback).

La pantalla se titula NO-SHOW. El nombre sale del problema y quedó como título de la herramienta.

Traducción a esta pantalla:

- El contenido es la agenda del día. Tipografía del sistema (`-apple-system`, `Segoe UI`, sans-serif). Fondo claro u oscuro, texto que se lee encima. Azul para confirmar, llegar y atender. Verde para aceptar un cupo.
- Sin ilustraciones ni copia de la marca UC CHRISTUS. El acceso puede llevar un tinte suave. Una nota flotante puede llevar una sombra corta para separarse del contenido.
- Cada estado de la cita lleva texto. El color acompaña y no es el único signo.
- Las acciones imposibles no se ofrecen. Confirmar va antes de marcar llegada, porque esa es la transición legal.
- El motivo de la oferta y los saltos se leen al lado del cupo, no en otra sección escondida.
- El acceso pide usuario y contraseña y no los comprueba. El perfil abre la pantalla de la secretaria o la de la jefa. El acceso lleva un tinte suave de color.
- Una acción de la agenda o de una oferta pide confirmación antes de ejecutarse. El error llega en un cuadro, no en una franja de la página.
- Hay un menú de ajustes: tema claro u oscuro, y reinicio de la demo al paquete.
- La pantalla se usa en escritorio, portátil, tablet y teléfono. En pantallas angostas las columnas se apilan y la página se desplaza.

## Seguridad

El OWASP Top 10 vigente es el de 2025. Es un mapa de riesgos, no un certificado: [OWASP Top 10](https://owasp.org/projects/top-ten). De esa lista, en esta demo importan inyección, configuración, cadena de suministro, condiciones excepcionales y logs. La autenticación real no entra: el enunciado dice que basta elegir el rol.

Controles que sí se construyen, porque son baratos y se pueden revisar:

1. Validar en el servidor cada cuerpo: estado dentro de la lista, identificadores con forma conocida, fecha con el formato del paquete. Un campo desconocido se rechaza. Guía: [Input Validation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html).
2. SQL solo con parámetros. Un `ORDER BY` sale de una lista fija, nunca del cliente. Guía: [Query Parameterization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html).
3. Un error inesperado responde 500 genérico. El stack queda en el log del proceso, no en el JSON. Guía: [Error Handling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html).
4. Cabeceras de la UI: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, sin `X-Powered-By`, y una CSP corta con `frame-ancestors 'none'`. Guía: [HTTP Headers Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html).
5. La UI y la API salen del mismo origen. No se abre CORS. MDN describe el valor por defecto: [CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS).
6. Límite de tamaño del cuerpo, del orden de unas decenas de KB, antes de interpretar el JSON. Node recomienda límites y timeouts en [Security best practices](https://nodejs.org/en/learn/getting-started/security-best-practices).
7. El repositorio no lleva `.env`, bases SQLite generadas ni el nombre de quien postula. `.env.example` vacío si hiciera falta una variable de puerto. Guía de secretos: [Secrets Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html).
8. `package-lock.json` se versiona. Antes de entregar se lee `npm audit --audit-level=high`. No se usa `npm audit fix --force`. Documentación: [npm-audit](https://docs.npmjs.com/cli/v10/commands/npm-audit).
9. El log de acceso guarda método, ruta, estado y duración. No guarda el cuerpo. Guía: [Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

Queda fuera, y decirlo en el README es la decisión profesional: login, cifrado de la base local, WAF, HIPAA, rate limit distribuido y listas negras de caracteres. Los datos son ficticios y el enunciado prohíbe el login real. Un rate limit simple en las escrituras puede agregarse al desplegar, si el hosting público lo pide. No bloquea la construcción.

## Documentación

GitHub pide que el README diga qué es el proyecto, para qué sirve y cómo empezar, y que el detalle largo viva en otro lado: [About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes).

El README de la raíz se mantiene al día con lo que ya se puede ejecutar. Lleva: cómo instalar y ejecutar, cómo corren las pruebas, decisiones, qué quedó fuera, la respuesta corta a las 5.000 personas y cómo se usó y se revisó la IA. Sin nombre, sin correo y sin diario de prompts. Al cerrar se contrasta con `docs/proceso.md` y con el correo del desafío.

`docs/proceso.md` sigue siendo la memoria interna. No se publica como si fuera el informe de la entrega. Cada cambio que altere una decisión, un comando o el alcance revisa el README, el plan, la estructura y el stack, y los actualiza en el mismo commit.

## Relación con las skills del proyecto

Estas skills ya piden lo mismo a un nivel general. Aquí queda el corte de este caso:

- `feature-implementation`: diff mínimo, identificadores en inglés, comentario solo de intención, prueba del criterio, verificación ejecutada.
- `solution-architecture`: capas cuando separan un riesgo; sin estilo obligatorio para todo proyecto.
- `quality-assurance`: el nivel de prueba sigue al riesgo. No hay un porcentaje de cobertura como objetivo.
- `security-review`: análisis de diseño proporcional. Sin exploits ni escaneos contra servicios ajenos.
- `code-review`: un defecto confirmado se separa de una sugerencia. La auditoría de este plan usa esa distinción.
- `implementation-planning`: el plan se actualiza cuando una decisión cambia. Implementar empieza cuando el plan está aceptado.

## Fuentes consultadas el 16-12-2026

- Martin Fowler: [TestPyramid](https://martinfowler.com/bliki/TestPyramid.html), [Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html), [TestCoverage](https://martinfowler.com/bliki/TestCoverage.html), [PresentationDomainDataLayering](https://martinfowler.com/bliki/PresentationDomainDataLayering.html), [CQRS](https://martinfowler.com/bliki/CQRS.html), [MicroservicePremium](https://martinfowler.com/bliki/MicroservicePremium.html).
- Google Testing Blog: [Just Say No to More End-to-End Tests](https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html).
- Kent C. Dodds: [Write tests. Not too many. Mostly integration.](https://kentcdodds.com/blog/write-tests).
- Playwright: [Best practices](https://playwright.dev/docs/best-practices). Vitest: [Why Vitest](https://vitest.dev/guide/why.html).
- OWASP Top 10 2025: [proyecto](https://owasp.org/projects/top-ten) y [Developer Guide](https://devguide.owasp.org/en/02-foundations/05-top-ten/). Hojas de validación, consultas parametrizadas, errores, cabeceras, logs y secretos en [Cheat Sheet Series](https://cheatsheetseries.owasp.org/).
- Node.js: [Security best practices](https://nodejs.org/en/learn/getting-started/security-best-practices). MDN: [CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS).
- Apple: [temas archivados](https://developer.apple.com/library/archive/documentation/UserExperience/Conceptual/TransitionGuide/index.html) y [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/).
- Google: [TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html). GitHub: [About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes).
