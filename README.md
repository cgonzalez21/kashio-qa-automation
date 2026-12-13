# Prueba Técnica QA Automation

Automatización de APIs con **Playwright + Cucumber + TypeScript**, pipeline de CI/CD en **GitHub Actions** y pruebas de performance con **k6**, sobre [FakeStoreAPI](https://fakestoreapi.com/) y [GoRest](https://gorest.co.in/).

El código, los escenarios Gherkin y los commits están en inglés; este documento y las respuestas están en español, como el enunciado.

| Qué                      | Dónde verlo                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Pipeline funcional       | [Actions › API Tests](https://github.com/cgonzalez21/kashio-qa-automation/actions/workflows/api-tests.yml)                 |
| Pipeline de performance  | [Actions › Performance Tests](https://github.com/cgonzalez21/kashio-qa-automation/actions/workflows/performance-tests.yml) |
| Reporte HTML de Cucumber | Artefacto `cucumber-report-run-…` de cada ejecución de API Tests (30 días)                                                 |
| Resultados de k6         | Artefacto `performance-results-run-…` y carpeta [`performance/results/`](performance/results)                              |

## Contenido

1. [Descripción del proyecto](#1-descripción-del-proyecto)
2. [Instalación y ejecución](#2-instalación-y-ejecución)
3. [Decisiones técnicas](#3-decisiones-técnicas)
4. [Comportamiento real de las APIs y limitaciones conocidas](#4-comportamiento-real-de-las-apis-y-limitaciones-conocidas)
5. [Parte 1 — Preguntas](#5-parte-1--preguntas)
6. [Parte 2 — CI/CD y preguntas](#6-parte-2--cicd-y-preguntas)
7. [Parte 3 — Resultados de performance y preguntas](#7-parte-3--resultados-de-performance-y-preguntas)
8. [Parte 4 — Casos](#8-parte-4--casos)
9. [Fuera del alcance pedido](#9-fuera-del-alcance-pedido)

---

## 1. Descripción del proyecto

Cucumber es el runner. Playwright se usa únicamente como cliente HTTP (`request.newContext()`); no se usa `@playwright/test`. El reporte es el HTML de Cucumber (`@cucumber/html-formatter`).

```
Features/            Escenarios Gherkin (un feature por recurso)
  fakestore/         products, carts, users, auth
  gorest/            flujo E2E de usuarios
  security/          autenticación, autorización y transporte (extra)
StepsDefinitions/    Steps: traducen Gherkin a llamadas de API Objects
PageObject/Api/      API Objects: un objeto por recurso; BaseApi concentra el CRUD
Utilities/           Cliente HTTP, configuración, logger, validador de esquemas
  environments/      Un JSON por ambiente: dev, qa, staging, prod
  schemas/           JSON Schemas de cada respuesta
  support/           World (contexto de Cucumber), hooks y tipos de parámetros
performance/         k6: tests/, config/thresholds.js, utils/helpers.js, results/
scripts/             Resúmenes para el pipeline y limpieza de datos de prueba
tests/unit/          Tests unitarios de los helpers (enmascarado de secretos)
.github/workflows/   api-tests.yml y performance-tests.yml
```

**Cobertura: 134 escenarios, todos `Scenario Outline` con `Examples`.**

| Bloque            | Escenarios | Qué cubre                                                                                                          |
| ----------------- | ---------- | ------------------------------------------------------------------------------------------------------------------ |
| FakeStore         | 93         | Todos los endpoints de Products, Carts, Users y Auth: listar, por id, crear, PUT, PATCH, DELETE, con sus negativos |
| GoRest            | 13         | Flujo E2E obligatorio (crear → actualizar email → consultar → duplicado 422), validaciones 422, 404 y UTF-8        |
| Seguridad (extra) | 28         | Autenticación, autorización, cabeceras y hallazgos de ambas APIs                                                   |

Cada escenario valida status, cabeceras cuando aplica, contrato por JSON Schema (campos obligatorios, tipos y reglas como `id > 0`) y, en creación y actualización, que lo recibido coincide con lo enviado.

## 2. Instalación y ejecución

**Requisitos:** Node.js 22 o superior (hay un `.nvmrc`) y, para performance, [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/).

```bash
nvm use                 # Node 22
npm ci                  # dependencias exactas del lockfile
cp .env.example .env    # y completar GOREST_TOKEN
```

El token se genera en GoRest y solo necesita el permiso de la API v2. El archivo `.env` está en `.gitignore`.

| Comando                                                             | Qué hace                                        |
| ------------------------------------------------------------------- | ----------------------------------------------- |
| `npm test`                                                          | Suite completa                                  |
| `npm run test:smoke`                                                | Solo `@smoke`                                   |
| `npm run test:regression`                                           | Solo `@regression`                              |
| `npm run test:fakestore` / `test:gorest`                            | Por API                                         |
| `npm run typecheck` / `lint` / `test:unit`                          | Verificaciones estáticas y tests unitarios      |
| `npm run perf:load` / `perf:stress` / `perf:spike` / `perf:journey` | Pruebas de k6                                   |
| `npm run perf:cleanup`                                              | Borra los usuarios que crea la prueba de estrés |

Variables opcionales, combinables con cualquier comando:

```bash
TEST_ENV=staging TAGS="@regression and not @gorest" PARALLEL=4 RETRY=1 npm test
```

El reporte queda en `reports/cucumber-report.html`, con el request y el response de cada step y los secretos enmascarados.

## 3. Decisiones técnicas

| Decisión                                                     | Por qué                                                                                                                                                     |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Un único `HttpClient` sobre `APIRequestContext`              | Un solo lugar para logging, timeouts, reintentos y enmascarado; los API Objects no repiten nada de eso.                                                     |
| `BaseApi` abstracta con el CRUD                              | Products, Carts, Users y GoRest Users heredan el CRUD y solo añaden sus endpoints propios. `AuthApi` no hereda porque no es un recurso CRUD.                |
| Steps de CRUD genéricos con el tipo `{resource}`             | Un step sirve a productos, carritos y usuarios; añadir un recurso no requiere steps nuevos.                                                                 |
| Payloads construidos desde tablas del feature                | Todos los datos de prueba viven en el feature; los steps no tienen datos fijos.                                                                             |
| Estado solo en el `World` de Cucumber                        | Cada escenario tiene su contexto; no hay variables globales, así que corre en paralelo y en orden aleatorio.                                                |
| Reintento solo de errores de red y solo en GET, PUT y DELETE | Repetir un POST podría crear datos dos veces. Un status inesperado nunca se reintenta: es un resultado, no una falla de red.                                |
| Negativos que afirman el comportamiento real                 | El enunciado pide "validar el comportamiento real del API". FakeStore responde 200 a un id inexistente; el test lo afirma y aquí queda documentado.         |
| Escenarios `@finding`                                        | Afirman una debilidad que existe hoy. Pasan mientras exista y fallan el día que se corrija, que es la señal para convertirlos en una verificación positiva. |
| Configuración: variable de entorno > archivo del ambiente    | Lo que cambia por ambiente está en JSON versionado; los secretos nunca están en archivos.                                                                   |
| ESLint con reglas de tipos + Prettier en CI                  | La regla más valiosa es `no-floating-promises`: un `await` olvidado hace pasar un step antes de que llegue la respuesta.                                    |

## 4. Comportamiento real de las APIs y limitaciones conocidas

Antes de escribir los tests exploré ambas APIs. Esto condiciona varias aserciones:

**FakeStoreAPI (es un mock: no persiste nada)**

- Un id inexistente no devuelve 404: responde `200` con cuerpo vacío (productos) o `null` (carritos y usuarios).
- `POST` con `{}` devuelve `201` con solo el `id`: no valida campos. El único `400` sale con JSON malformado.
- `PUT` y `PATCH` sobre un id inexistente devuelven `200`. `DELETE` devuelve el recurso pero no lo borra: al consultarlo de nuevo sigue ahí.
- `POST /users` devuelve solo un `id` que no es estable, así que ahí no se puede validar "enviado = recibido".
- Login correcto: `201` con token. Credenciales malas: `401`; body vacío: `400`; ambos en texto plano.

**GoRest**

- Distingue mayúsculas en el email: el mismo email con otra capitalización se acepta como nuevo (`201`).
- Dos mensajes de `401`: `Authentication failed` cuando no hay token e `Invalid token` cuando el token es inválido.
- Los usuarios creados con un token son privados: un cliente sin token recibe `404` al consultarlos.
- Cuota por token: 300 llamadas por minuto; al excederla responde `429`.

---

## 5. Parte 1 — Preguntas

### 1. ¿Qué aspectos mejorarías en tu solución si tuvieras más tiempo?

- **Contratos generados desde OpenAPI** en lugar de JSON Schemas escritos a mano, para detectar cambios de contrato sin mantenerlos manualmente.
- **Mock para los casos que la API real no permite probar.** FakeStore no persiste, así que "crear y luego leer" o "borrar y obtener 404" no se pueden verificar de verdad; con un mock (WireMock o similar) esos flujos críticos serían deterministas.
- **Historial de reportes** (Allure o ReportPortal) para ver tendencias; hoy cada ejecución tiene su artefacto, pero no hay vista histórica.
- **Acciones de GitHub fijadas por hash** y no por versión mayor, y Dependabot para actualizarlas.
- **Carga distribuida** con k6-operator en Kubernetes o k6 Cloud si hiciera falta más de un generador de carga.
- **Imagen Docker** con Node y k6 para que cualquiera ejecute todo con un comando.

### 2. ¿Cómo parametrizarías el test para ejecutarlo en distintos ambientes?

Ya está implementado. `TEST_ENV` selecciona un archivo de [`Utilities/environments/`](Utilities/environments); añadir un ambiente es añadir un JSON, sin tocar código. Un valor desconocido falla al arrancar con la lista de valores válidos.

| Ambiente  | Estrategia                                                                    | Diferencia en configuración    |
| --------- | ----------------------------------------------------------------------------- | ------------------------------ |
| `dev`     | Feedback rápido mientras se desarrolla                                        | Timeout de 10 s y 1 reintento  |
| `qa`      | Regresión completa; es el valor por defecto                                   | Timeout de 15 s y 2 reintentos |
| `staging` | Regresión completa como ensayo previo a producción; aquí correría performance | Igual que `qa`                 |
| `prod`    | **Solo lectura**                                                              | `tagFilter: "not @write"`      |

Los 32 `Scenario Outline` que crean, modifican o borran datos (77 escenarios al expandir sus `Examples`) están etiquetados `@write`. En `prod` el filtro del ambiente se combina con los tags pedidos (`cucumber.js`), así que una petición puede reducir la ejecución pero nunca ampliarla: en `prod` corren 57 de 134 escenarios.

- **Precedencia:** variable de entorno > archivo del ambiente. `FAKESTORE_BASE_URL` o `GOREST_BASE_URL` permiten apuntar a otro host sin editar archivos.
- **Secretos:** nunca en los archivos; cada ambiente tendría su propio secret en su GitHub Environment (el job declara `environment`), y `prod` llevaría revisores obligatorios.
- **Honestidad sobre el alcance:** las dos APIs públicas tienen un solo host, así que hoy las URLs coinciden en los cuatro archivos. Lo que varía es la estrategia de ejecución.

### 3. Si manejaras datos sensibles para pruebas (tokens, passwords), ¿cómo lo gestionarías?

- **Local:** archivo `.env` cargado con `dotenv` y excluido en `.gitignore`. El repo solo contiene `.env.example`, sin valores.
- **CI:** el token es un GitHub Secret inyectado como variable de entorno del job. Nunca aparece en el YAML ni en el código.
- **Lectura tardía:** `config.goRestToken` se lee solo cuando un escenario lo necesita y falla con un mensaje claro si falta, de modo que FakeStore corre sin token.
- **Logs y reporte:** `Utilities/logger.ts` enmascara las cabeceras `Authorization`, `Cookie` y `Set-Cookie` y las claves `password`, `token` y `access_token` del body. El reporte HTML muestra `Bearer ******`. Esto tiene tests unitarios (`tests/unit/logger.test.ts`), y además busqué el token literal en el reporte generado y no aparece.
- **Mínimo privilegio:** el token solo tiene permiso sobre la API v2 y fecha de expiración.
- **Con más alcance:** un gestor de secretos (Vault, AWS Secrets Manager) con rotación automática, y escaneo de secretos en el repo (gitleaks o GitHub secret scanning).

### 4. ¿Qué estrategia usarías para evitar flakiness y hacer los tests confiables?

Lo implementado:

- **Datos dinámicos:** cada email de GoRest lleva timestamp más un sufijo aleatorio de faker, así que reejecuciones y ejecuciones en paralelo nunca chocan.
- **Independencia demostrada:** la suite corre en **orden aleatorio** por defecto; la semilla se imprime para reproducir una ejecución.
- **Sin estado compartido:** el `id` creado vive en el `World` del escenario, no en variables globales.
- **Limpieza:** los usuarios creados se registran al instante y se borran en el hook `After`, aunque un step posterior falle.
- **Sin esperas fijas:** no hay ningún `sleep`; cada llamada espera su respuesta con timeout explícito.
- **Reintentos con criterio:** el cliente HTTP reintenta solo errores de red y solo en métodos idempotentes. Un POST no se reintenta.
- **El flaky se mide, no se esconde:** en CI hay un reintento por escenario (`RETRY=1`); el que pasa al segundo intento se reporta como _flaky_ en el resumen del job, con su tasa.
- **Timeouts coherentes:** el timeout del step se deriva del timeout de la petición por el número de intentos.

### 5. ¿Cómo estructurarías la suite para separar smoke vs regression y acelerar feedback?

- **Tags:** `@smoke` marca el camino crítico de cada recurso (39 escenarios, unos 10 s); `@regression` incluye todo (134). Otros tags permiten recortar por API (`@fakestore`, `@gorest`), por tipo (`@negative`, `@security`) o por efecto (`@write`).
- **Cuándo corre cada uno:** pull request → `@smoke`; merge a `develop` → `@regression`; merge a `main` → `@smoke`; ejecución nocturna sobre `main` → `@regression`; manual → la expresión que se indique.
- **Paralelismo:** 4 workers por defecto en CI (`PARALLEL`), posible porque los escenarios son independientes. La regresión completa tarda unos 20 s.
- **Priorización:** las verificaciones más baratas van primero en el pipeline (tipos, lint, tests unitarios) y fallan antes de gastar llamadas de red.
- **Si la suite creciera:** dividiría la regresión en jobs por API con una matriz, y mantendría el smoke por debajo de un minuto como regla.

---

## 6. Parte 2 — CI/CD y preguntas

**Workflow:** [`.github/workflows/api-tests.yml`](.github/workflows/api-tests.yml)

| Requisito              | Implementación                                                            |
| ---------------------- | ------------------------------------------------------------------------- |
| Ejecución automática   | `npm ci`, verificación de tipos, lint, tests unitarios y `npm test`       |
| Reporte como artefacto | HTML y JSON de Cucumber, 30 días, se sube aunque los tests fallen         |
| Manual                 | `workflow_dispatch` con inputs `tags`, `environment` y `parallel`         |
| Automático             | Push a `main` y `develop`; pull request hacia ambas                       |
| Programado             | Regresión nocturna por cron                                               |
| Secretos               | `GOREST_TOKEN` como GitHub Secret; enmascarado en logs y reporte          |
| Resumen                | Tabla en la página del job: escenarios, fallos, flaky y tasa de flakiness |

**Secrets necesarios:** `GOREST_TOKEN` (Settings → Secrets and variables → Actions). Si falta, por ejemplo en un PR desde un fork, los escenarios de GoRest se omiten con un aviso en lugar de fallar.

**Evidencia de ejecución:**

- Pull request (`@smoke`, 39 escenarios): [ejecución](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49153251435)
- Merge a `develop` (`@regression`, 134 escenarios): [ejecución](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49169345544)
- Merge a `main` (`@smoke`, 39 escenarios): [ejecución](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49169857524)
- Programada (regresión, 134 escenarios): [ejecución por cron](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49090058575)
- Performance (load, spike, journey y stress, con limpieza de datos): [ejecución completa en verde](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49173149575)

GitHub no garantiza la hora de las ejecuciones programadas: en la verificación ambas arrancaron con horas de retraso. Por eso los cron usan el minuto 17 y no el 0, y ninguna prueba depende de la hora exacta.

### 1. ¿Cómo harías para ejecutar solo Smoke en PR y Regression nightly?

Está implementado en un solo workflow. Un paso elige los tags según el evento y la rama:

```bash
case "$EVENT_NAME:$BRANCH" in
  workflow_dispatch:*) tags="$REQUESTED_TAGS" ;;   # lo que pida quien lo lanza
  pull_request:*)      tags="@smoke" ;;            # feedback rápido antes del merge
  push:main)           tags="@smoke" ;;            # confirma la promoción a main
  *)                   tags="@regression" ;;       # merge a develop y cron nocturno
esac
```

| Momento      | Rama                     | Tags          | Por qué                                                                                            |
| ------------ | ------------------------ | ------------- | -------------------------------------------------------------------------------------------------- |
| Pull request | hacia `develop` o `main` | `@smoke`      | Feedback en segundos antes de fusionar                                                             |
| Merge        | `develop`                | `@regression` | Es la rama de integración: cada cambio se prueba completo                                          |
| Merge        | `main`                   | `@smoke`      | El código ya pasó la regresión en `develop`; aquí solo se confirma la promoción                    |
| Nightly      | `main`                   | `@regression` | Regresión diaria de lo liberado; también detecta cambios en las APIs externas sin que haya commits |

GitHub ejecuta los cron siempre sobre la rama por defecto (`main`), así que la regresión nocturna nunca corre en `develop`. El trigger de push a `main` se mantiene porque el enunciado lo pide; lo que cambia es cuánto se ejecuta. Elegí un workflow con selección de tags y no dos workflows separados para no duplicar los pasos de instalación, reporte y resumen. Separaría en dos archivos si los jobs empezaran a diferir (por ejemplo, una matriz por ambiente solo de noche).

### 2. ¿Cómo manejarías variables sensibles (token GoRest) sin exponerlas en el repo?

- El token vive como **GitHub Secret** y llega al job como variable de entorno (`GOREST_TOKEN: ${{ secrets.GOREST_TOKEN }}`); GitHub lo enmascara en los logs.
- En local, `.env` ignorado por git; el repo solo tiene `.env.example`.
- Los inputs manuales se pasan por variables de entorno y no se interpolan dentro del script, para evitar inyección de comandos.
- El workflow declara `permissions: contents: read`: el token del job no puede escribir en el repo.
- El job declara `environment`, así que cada ambiente puede tener su propio secret y, en `prod`, aprobación manual.
- El reporte publicado como artefacto no contiene el token: el logger lo enmascara antes de escribirlo.

### 3. ¿Qué harías si el pipeline falla por intermitencia del API externo?

Por capas, de la más barata a la más cara:

1. **Reintento de red en el cliente** (ya está): errores de conexión en GET, PUT y DELETE se reintentan con pausa creciente.
2. **Reintento del escenario** (ya está): `RETRY=1` en CI. El escenario que pasa al reintentar queda marcado como flaky, visible en el resumen.
3. **Timeouts explícitos** (ya está): 15 s por petición y 15 min por job, para que un API colgado no bloquee el pipeline.
4. **Distinguir causa:** el resumen separa fallos de flaky. Si la tasa de flakiness sube, el problema es el API o la red, no el código.
5. **Circuit breaker:** una verificación previa de salud (un GET simple a cada API). Si el API está caído, el job termina como "API no disponible" en vez de reportar decenas de fallos falsos.
6. **Mock para lo crítico:** los tests que bloquean un merge no deberían depender de un tercero. Correría esos contra un mock y dejaría el API real para la ejecución nocturna.

### 4. ¿Cómo versionarías y almacenarías evidencias (reportes, logs) para auditoría?

- **Hoy:** cada ejecución sube el reporte como artefacto con nombre `cucumber-report-run-<número>-<sha>`. El número de ejecución y el commit identifican exactamente qué código produjo qué evidencia. Retención: 30 días.
- **Trazabilidad:** el reporte incluye cada request y response con su duración, y el resumen del job registra ambiente, tags y resultados.
- **Para auditoría real**, 30 días no alcanzan. Publicaría los reportes en almacenamiento duradero (S3 o equivalente) con ruta `ambiente/fecha/run-sha/`, política de retención acorde a la norma aplicable y escritura inmutable.
- **Historial navegable:** Allure o ReportPortal, que conservan tendencias entre ejecuciones.
- **Resultados de k6:** los resúmenes JSON se versionan en `performance/results/` y también se suben como artefacto.

### 5. ¿Qué métricas incorporarías (tiempo, estabilidad, flakiness rate) y dónde las verías?

Ya se calculan en cada ejecución y se ven en el resumen del job (`scripts/write-job-summary.js`):

| Métrica                                           | Para qué sirve                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------ |
| Escenarios totales, pasados y fallidos            | Estado de la ejecución                                             |
| Flaky (pasaron al reintentar) y tasa de flakiness | Estabilidad; si sube, hay que investigar antes de que se normalice |
| Tiempo de ejecución de steps                      | Detectar que la suite o el API se vuelven lentos                   |

Añadiría, con historial:

- **Tasa de éxito del pipeline** por semana y **tiempo de feedback en PR**.
- **Tiempo medio de reparación** de un test roto.
- **Ranking de escenarios más inestables**, para atacar primero los que más ruido generan.

Dónde: un dashboard de Grafana alimentado por el JSON de Cucumber, o Allure/ReportPortal. Con alertas a Slack cuando la regresión nocturna falla o la flakiness supera un umbral (por ejemplo, 2 %).

---

## 7. Parte 3 — Resultados de performance y preguntas

**Scripts:** [`performance/tests/`](performance/tests) · **Umbrales:** [`performance/config/thresholds.js`](performance/config/thresholds.js) · **Workflow:** [`performance-tests.yml`](.github/workflows/performance-tests.yml) (manual con selector y semanal, artefacto de 30 días).

### Cómo se deriva el umbral de throughput

No es un valor arbitrario. Se calcula en `minimumThroughput()`:

```
throughput mínimo = VUs promedio / (latencia máxima aceptable + think time)
VUs promedio      = (25,5 × 30 s + 50 × 60 s + 25 × 30 s) / 120 s ≈ 37,6
throughput mínimo = 37,6 / (0,5 s + 1 s) ≈ 25 req/s
```

Se usa el promedio de VUs de toda la prueba (las rampas cuentan) y la latencia del SLO (P95 de 500 ms): si el throughput baja de 25 req/s, el API es más lento que lo acordado. La fórmula predice bien lo observado: con la latencia real de 0,23 s da 37,6 / 1,23 ≈ 30,6 req/s, y se midieron 30,5.

### Resultados de Pruebas de Performance

**Load Test** — `GET /products`, 1 → 50 VUs en 30 s, 50 VUs por 1 min, → 0 en 30 s

|                       | Local      | GitHub Actions |
| --------------------- | ---------- | -------------- |
| VUs máximos           | 50         | 50             |
| Response time P95     | 334 ms     | 308 ms         |
| Throughput            | 30,5 req/s | 31,7 req/s     |
| Error rate            | 0 %        | 0 %            |
| ¿Pasó los thresholds? | ✅         | ✅             |

**Stress Test** — `POST /users` en GoRest, 0 → 50 → 100 → 200 VUs en 3 fases de 1 min

|                                                    | Local                       | GitHub Actions                                                  |
| -------------------------------------------------- | --------------------------- | --------------------------------------------------------------- |
| Punto de quiebre (error rate > 5 %)                | Tramo de 21–30 VUs (11,1 %) | Tramo de 21–30 VUs (30,8 %); primer 429 a los 33,5 s con 27 VUs |
| Response time P95 de las creaciones exitosas (201) | 791 ms                      | 439 ms                                                          |
| P95 por fase, incluidos los 429 (fases 1 / 2 / 3)  | 753 / 733 / 746 ms          | 367 / 402 / 456 ms                                              |
| Error rate total                                   | 90,3 %                      | 91,1 %                                                          |
| Throughput                                         | 55,7 req/s                  | 62,3 req/s                                                      |
| Usuarios creados (y borrados después)              | 985                         | 1 005                                                           |
| Rate limiting detectado                            | **Sí**                      | **Sí**                                                          |

_Comportamiento observado:_ hasta 20 VUs no hay errores; a partir de 31 VUs el error supera el 80 %. **Todos los errores son `429`; no hubo ningún `5xx`.** El servidor no se rompe: rechaza rápido lo que excede la cuota, y la latencia de las creaciones exitosas se mantiene estable.

_Qué es realmente el punto de quiebre:_ no es una capacidad del servidor medida en VUs, sino el agotamiento de la **cuota del token: 300 llamadas por minuto, unas 5 por segundo**. Con la rampa de la fase 1 (50 VUs en 60 s) y una iteración de unos 1,3 s (latencia + 1 s de think time), las peticiones acumuladas llegan a 300 hacia los 31 s, con unos 26 VUs activos, que es lo observado (33,5 s y 27 VUs). Con otra rampa u otro token el número de VUs cambiaría; lo transferible es el límite de 5 req/s sostenidas, equivalente a unos 7 VUs con este think time.

En el workflow, que el estrés cruce el umbral `http_req_failed < 5 %` se reporta como hallazgo y no como fallo, porque ese cruce es justamente lo que la prueba busca. Cualquier otro error sí hace fallar el job. [Ejecución completa en verde: load, spike, journey y stress, con limpieza de 1 005 usuarios](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49173149575).

**Spike Test (opcional)** — `GET /products`, 10 VUs por 30 s, pico de 100 VUs por 30 s, 10 VUs por 1 min

| Fase                  | P95 local | P95 GitHub Actions |
| --------------------- | --------- | ------------------ |
| Base (10 VUs)         | 362 ms    | 327 ms             |
| Pico (100 VUs)        | 254 ms    | 176 ms             |
| Recuperación (10 VUs) | 328 ms    | 180 ms             |

Error rate: 0 %. ✅ Pasó los thresholds. La latencia no sube durante el pico.

### Análisis y conclusiones

#### 1. ¿Qué cuellos de botella identificaste?

- **Tamaño de la respuesta sin comprimir (FakeStore).** La primera versión del script no pedía compresión: la lista pesa 10,6 KB sin comprimir frente a 4,4 KB comprimida. El servidor respondía rápido (espera P95 de 346 ms), pero la descarga añadía hasta 455 ms y el P95 total era 696 ms, fuera del SLO. Al enviar `Accept-Encoding` el P95 bajó a 334 ms. Ambos resultados están guardados para compararlos (`load-test-products-no-compression-summary.json`).
- **Rate limiting (GoRest).** El límite real no es la capacidad del servidor sino la cuota de 300 llamadas por minuto por token.
- **Protección anti-bots (Cloudflare).** Ambas APIs están detrás de Cloudflare, que filtra las peticiones antes de que lleguen al servidor. Desde GitHub Actions respondía `403` con un desafío al User-Agent por defecto de k6. Lo comprobé aislando variables (5 peticiones por combinación): con el User-Agent por defecto, `403` siempre, con o sin `Accept-Encoding`; con un User-Agent propio, `200` siempre.
- **Latencia de red.** El mismo test varía según el origen y el momento: en GitHub Actions el P95 de la carga fue 116 ms en una ejecución y 308 ms en otra, y 334 ms desde mi equipo. Parte de lo medido es la red hasta Cloudflare, no el API.

#### 2. ¿Cómo interpretaste los resultados?

En este orden:

1. **Error rate primero.** Si hay muchos errores, los tiempos no significan nada: una respuesta `429` es rápida y "mejora" el promedio.
2. **P95 y no el promedio.** El promedio esconde a los usuarios lentos; el P95 describe lo que vive casi todo el mundo.
3. **Throughput contra lo esperado.** Comparado con el valor derivado de la fórmula, no con un número inventado.
4. **Desglose del tiempo.** `http_req_waiting` (servidor) frente a `http_req_receiving` (descarga) fue lo que reveló que el cuello de botella era el tamaño de la respuesta.
5. **Por tramo, no solo el total.** En el estrés, el total (90 % de error) no dice dónde se rompe; el desglose por VUs activos sí: 0 % hasta 20, 11 % entre 21 y 30.

Además, lo que se mide es Cloudflare más la red más el servidor, no el servidor solo.

#### 3. ¿Qué mejoras propondrías?

- **Caché en el CDN para `GET /products`.** Es un catálogo que cambia poco y hoy Cloudflare no lo cachea; con un TTL corto la mayoría de peticiones no llegaría al servidor.
- **Compresión siempre activa** y **paginación por defecto** para no devolver el catálogo completo.
- **Rate limiting más informativo en GoRest:** la respuesta `429` no trae `Retry-After`, así que el cliente no sabe cuánto esperar. Añadirlo permite reintentar con criterio.
- **Para el consumidor de GoRest:** respetar la cuota con espera y reintento, y agrupar altas si el API lo permitiera.
- **Si el límite fuera la capacidad** (no fue el caso): escalamiento horizontal, optimización de consultas e índices, y medición con APM antes de decidir.

#### 4. ¿Cómo integrarías estas pruebas en CI/CD?

Ya están integradas en [`performance-tests.yml`](.github/workflows/performance-tests.yml):

- **Manual** con selector (`load`, `stress`, `spike`, `journey`, `all`) y **programada** los domingos a las 02:17 UTC, lejos de la regresión nocturna.
- **Umbrales como criterio de aceptación:** en carga, spike y journey, cruzar un umbral hace fallar el job. En el estrés el cruce es el hallazgo buscado y se reporta como aviso.
- **Sin solapamiento:** `concurrency` impide dos ejecuciones a la vez, que se distorsionarían entre sí.
- **Protecciones:** si más de la mitad de las peticiones fallan, la prueba se aborta; si la protección anti-bots bloquea al generador, la ejecución se reporta como "bloqueada", no como fallo de rendimiento.
- **Limpieza:** un paso borra siempre los usuarios que crea el estrés.
- **Resultados:** artefacto de 30 días y un resumen en lenguaje claro en la página del job.

No las pondría en cada PR: son lentas y cargan un sistema de terceros. En un proyecto propio correría una prueba de carga corta contra staging antes de cada release, con alerta a Slack si falla.

#### 5. ¿Qué herramientas adicionales usarías para monitoreo en producción?

- **APM** (Datadog, New Relic o Elastic APM) para ver en qué parte del código o de la base de datos se va el tiempo; k6 solo ve el sistema desde fuera.
- **Métricas en tiempo real** con Prometheus y **dashboards** en Grafana: latencia por percentil, tasa de errores, tráfico y saturación.
- **k6 con salida a Grafana** para ver las pruebas junto a las métricas del servidor en la misma línea de tiempo.
- **Monitoreo sintético:** el recorrido de usuario ejecutado cada pocos minutos contra producción, a muy baja carga.
- **Alertas basadas en SLO** y **trazas distribuidas** (OpenTelemetry) para seguir una petición entre servicios.

### Preguntas obligatorias (Parte 3)

#### 1. ¿Cuál fue el comportamiento de las APIs bajo carga?

- **FakeStore, carga normal (50 VUs):** estable. 0 % de errores en 3 687 peticiones, P95 de 334 ms y 30,5 req/s; cumple los tres umbrales.
- **FakeStore, pico (10 → 100 VUs):** absorbe el pico sin degradarse. El P95 durante el pico (254 ms) es incluso menor que en la base (362 ms), y la recuperación es inmediata. La latencia no depende de la carga en este rango.
- **GoRest, estrés (hasta 200 VUs):** se comporta como un sistema bien protegido. Sirve sin errores hasta agotar la cuota, y a partir de ahí rechaza con `429` de forma rápida y constante, sin errores de servidor y sin que suba la latencia.

#### 2. ¿Identificaste algún cuello de botella o límite?

Sí, tres, detallados en la sección de análisis:

- **Límite:** la cuota de GoRest de 300 llamadas por minuto (unas 5 por segundo), agotada hacia los 30 s, cuando había entre 21 y 30 VUs. Es el punto de quiebre; el número de VUs depende de la rampa.
- **Cuello de botella:** la descarga de la respuesta sin comprimir en FakeStore (P95 de 696 ms frente a 334 ms comprimida).
- **Límite de acceso:** Cloudflare bloquea el User-Agent por defecto de k6 desde las IPs de GitHub.

No encontré timeouts ni degradación por carga en ninguna de las dos APIs dentro de los volúmenes probados.

#### 3. ¿Qué métricas consideras más importantes para evaluar performance?

1. **Error rate:** condiciona la lectura de todo lo demás.
2. **Latencia en percentiles (P95, P99):** la experiencia real de los usuarios.
3. **Throughput:** cuánto trabajo atiende el sistema; si suben los usuarios y el throughput se estanca, se llegó al límite.
4. **Utilización de recursos** (CPU, memoria, conexiones): explica el porqué. Aquí no es observable porque las APIs son de terceros; es la gran diferencia con probar un sistema propio.

Y una quinta que añadí: la **duración de un recorrido completo**, porque el usuario no percibe endpoints sino flujos.

#### 4. ¿Cómo diferenciarías una prueba de carga vs una de estrés?

|                    | Carga                                                 | Estrés                                           |
| ------------------ | ----------------------------------------------------- | ------------------------------------------------ |
| Pregunta           | ¿Cumple los objetivos con el tráfico esperado?        | ¿Dónde se rompe y cómo se comporta al romperse?  |
| Configuración      | VUs del tráfico normal, sostenidos (50 VUs por 1 min) | VUs crecientes más allá de lo normal (hasta 200) |
| Umbrales           | Son criterios de aceptación: deben cumplirse          | Se espera que se crucen: el cruce es el hallazgo |
| Resultado esperado | Verde                                                 | Un punto de quiebre identificado                 |
| Interpretación     | Cumple o no cumple el SLO                             | Capacidad máxima, forma de fallar y recuperación |

En este proyecto: la carga terminó en verde cumpliendo el SLO, y el estrés encontró el límite (la cuota de 300 llamadas por minuto, agotada hacia los 30 s) y falló de forma controlada con `429`.

#### 5. ¿Qué estrategia usarías para pruebas de performance en un ambiente real?

- **Ambiente dedicado** y parecido a producción en tamaño y datos; nunca compartido con pruebas funcionales, que se distorsionarían mutuamente.
- **Datos sintéticos** generados con volumen realista, identificables y con limpieza automática. Aquí cada usuario del estrés lleva un email con patrón propio y un paso del pipeline los borra siempre. Datos reales solo anonimizados.
- **Ventanas de ejecución** acordadas, fuera de horas pico, y avisadas a los equipos afectados.
- **Coordinación con la infraestructura de borde.** La experiencia con Cloudflare lo muestra: un WAF o un filtro anti-bots bloquea o limita el tráfico de prueba. Hay que acordar una regla que permita al generador de carga (por IP o por una cabecera identificadora) o apuntar a un ambiente sin ese filtro; de lo contrario se mide el filtro y no el sistema. Un `403` del filtro no es un fallo de rendimiento.
- **Modelo de carga basado en tráfico real** (mezcla de endpoints y think times tomados de analítica), no en un único endpoint.
- **Observabilidad del lado del servidor** durante la prueba, para explicar los resultados.
- **En producción:** solo lectura y carga muy baja (monitoreo sintético), nunca estrés.

#### 6. ¿Cómo automatizarías la detección de regresiones de performance?

- **Línea base versionada:** los resúmenes JSON de `performance/results/` son el punto de partida. Tras cada ejecución, un script compararía contra la línea base y fallaría si el P95 empeora más de un margen (por ejemplo, 20 %) o si aparece error rate.
- **Umbrales en el código:** ya detienen el pipeline si se incumple el SLO absoluto.
- **Tendencia:** enviar los resultados de cada ejecución a una serie temporal (Prometheus o InfluxDB con Grafana) para ver degradaciones graduales que no cruzan el umbral.
- **Ejecución periódica:** la semanal ya existe; añadiría una corta antes de cada release.
- **Alertas automáticas** a Slack con enlace a la ejecución.
- **Cuidado con el ruido:** comparar siempre desde el mismo origen. El mismo test da 334 ms en local y entre 116 y 308 ms en CI, así que la línea base debe ser la de CI y basarse en varias ejecuciones.

---

## 8. Parte 4 — Casos

### Caso 1. Code review de un Pull Request

#### 1. Problemas ordenados por severidad

| #   | Problema                                                                                     | Por qué                                                                                                            |
| --- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | Token fijo en el código (`Bearer abc123token`, dos veces) y además impreso con `console.log` | Un secreto en el repo y en los logs de CI queda expuesto para siempre; hay que revocarlo.                          |
| 2   | El primer step lee el body dos veces: `res.json()` y después `res.text()`                    | El body de `fetch` solo se puede leer una vez; la segunda lectura lanza error y el step falla siempre.             |
| 3   | El `Then` consulta el usuario sin cabecera `Authorization`                                   | En GoRest los usuarios creados con token son privados; sin token responde 404, así que la aserción no puede pasar. |
| 4   | Emails fijos (`test@test.com`, `otro@test.com`)                                              | La segunda ejecución recibe 422 por email duplicado: el test solo pasa una vez.                                    |
| 5   | No se valida el status de la creación                                                        | Si el POST falla, `userId` queda `undefined` y el error aparece más tarde, lejos de la causa.                      |
| 6   | `let userId` a nivel de módulo                                                               | Estado compartido entre escenarios; "creo otro usuario" lo pisa y en paralelo es impredecible.                     |
| 7   | `setTimeout` de 3 s                                                                          | Espera fija: lenta cuando no hace falta e insuficiente cuando sí.                                                  |
| 8   | Step duplicado, URL fija, datos en el código, sin limpieza                                   | Cada cambio hay que hacerlo dos veces, no sirve para otro ambiente y deja usuarios basura.                         |

#### 2. Tres comentarios de review

> **Sobre `Authorization: 'Bearer abc123token'` y el `console.log`:** Esto hay que resolverlo antes de fusionar: el token queda en el historial del repo y en los logs de CI. ¿Puedes revocarlo en GoRest y leer el nuevo desde `process.env.GOREST_TOKEN`? Si quieres te paso cómo lo tenemos con `.env` y el secret del pipeline. El log lo quitaría; el cliente HTTP ya registra request y response con el token enmascarado.

> **Sobre `email: 'test@test.com'`:** Con un email fijo, la segunda ejecución va a dar 422 porque GoRest exige email único, y lo veremos como un fallo intermitente en CI. Propongo generarlo con timestamp o faker y guardarlo en el contexto del escenario. De paso, valida aquí el `201`: si la creación falla, hoy el error salta dos steps después y cuesta encontrar la causa.

> **Sobre `let userId` y "creo otro usuario":** Buena idea cubrir dos usuarios. Dos cosas: la variable de módulo se comparte entre escenarios y el segundo step la pisa, así que en paralelo no sabremos qué id validamos; mejor guardarla en el `World`. Y como el segundo step es copia del primero, ¿lo unimos en uno parametrizado (`creo un usuario llamado {string}`) con los datos en un `Scenario Outline`?

#### 3. Refactor de un step, por capas

```gherkin
# Feature — los datos viven aquí
Scenario Outline: Create the user "<name>"
  Given a unique email with prefix "<emailPrefix>" stored as "email"
  When I create a GoRest user named "<name>" with gender "<gender>", status "<status>" and the stored email "email"
  Then the response status code is 201

  Examples:
    | name      | gender | status | emailPrefix |
    | Test User | male   | active | test.user   |
    | Otro User | female | active | otro.user   |
```

```ts
// Step (StepsDefinitions) — traduce Gherkin; no conoce URLs ni cabeceras
When('I create a GoRest user named {string} with gender {string}, status {string} and the stored email {string}',
  async function (this: ApiWorld, name: string, gender: string, status: string, emailKey: string) {
    const user = { name, gender, status, email: this.recall<string>(emailKey) };
    this.response = await this.goRestUsers().create(user);          // estado en el World
    if (this.response.status === 201) this.goRestUserIdsToCleanUp.push(this.response.body.id);
  });

// API Object (PageObject/Api) — conoce el endpoint
export class GoRestUsersApi extends BaseApi<GoRestUser> {
  constructor(httpClient: HttpClient) { super(httpClient, '/users'); }
}

// Utilities — URL por ambiente, token desde el entorno, logging enmascarado
new HttpClient(requestContext, { baseUrl: config.goRestBaseUrl, defaultHeaders: { Authorization: `Bearer ${config.goRestToken}` }, ... }, logSink);
```

#### 4. ¿Qué principio le enseñarías primero?

**Separación de responsabilidades por capas** (el Page Object Model adaptado a APIs): el feature tiene los datos, el step traduce, el API Object conoce el endpoint y Utilities conoce la configuración y los secretos.

Lo elegiría antes que DRY porque casi todos los problemas del PR son consecuencia de no tenerlo: el token está en el step porque no hay una capa de configuración; la URL se repite porque no hay API Object; el step está duplicado porque los datos viven en el código y no en el feature. Enseñar "no dupliques" corregiría el síntoma en este archivo; enseñar las capas evita que el token, la URL y los datos vuelvan a aparecer en el siguiente step. La única excepción es el secreto expuesto: eso no se enseña, se corrige hoy.

### Caso 2. Triage de una ejecución nocturna

#### 1. Clasificación de cada fallo

| Fallo | Categoría                       | Evidencia                                                                                                                                                                                                                                                                                                                                                               |
| ----- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1    | Entorno / datos / configuración | El mismo test pasa en local con otro token y falla 3 veces seguidas en CI: el código no cambió, cambió la credencial de CI. Además GoRest responde `Authentication failed` cuando **no llega token** e `Invalid token` cuando es inválido (lo verifiqué en esta prueba); el mensaje apunta a un secret vacío o no disponible. La cabecera enmascarada no permite verlo. |
| F2    | Intermitencia (flaky)           | 3 rojos de 20 (15 %), pasa al reejecutar y no hay response: es la conexión, no una aserción.                                                                                                                                                                                                                                                                            |
| F3    | Defecto del test                | El log muestra que el segundo POST no envía el mismo email: `QA.User+142@mail.com` frente a `qa.user+142@mail.com`. Solo cambian las mayúsculas, y GoRest las distingue, por eso responde 201. El test no prueba un duplicado.                                                                                                                                          |
| F4    | Limitación conocida de la API   | Falla desde que se creó y la respuesta es `200` con el producto completo: FakeStore no persiste los borrados. La expectativa de 404 nunca pudo cumplirse.                                                                                                                                                                                                               |

_Supuesto en F3:_ la regla de negocio no exige unicidad sin distinguir mayúsculas. Si la exigiera, sería además un defecto del producto.

#### 2. Primera verificación concreta

- **F1:** comprobar que el secret existe y llega al job: `gh secret list` (fecha de última actualización) y un paso que imprima solo la longitud de `GOREST_TOKEN`. Si es 0, falta el secret; si no, revisar la expiración del token en GoRest.
- **F2:** mirar las horas de los 3 rojos y la duración de ese request en los verdes. ¿Coinciden en horario o la latencia viene subiendo?
- **F3:** `git log -p` de hoy sobre el step y el feature para ver qué cambió la capitalización; después repetir el POST con el email idéntico byte a byte y confirmar el 422.
- **F4:** `curl -X DELETE` seguido de `curl` al mismo id, para confirmar el comportamiento contra la documentación de FakeStore.

#### 3. Priorización

1. **F1 primero.** Impacto alto: sin token no corre ningún test autenticado de GoRest, así que tapa cualquier otro defecto. Lleva 3 ejecuciones y el arreglo es barato.
2. **F3.** Es nuevo de hoy: algo cambió y conviene revisarlo con el cambio fresco. Además el escenario da una falsa sensación de cobertura.
3. **F2.** Molesto pero conocido; no bloquea.
4. **F4 al final.** Siempre ha estado rojo y no esconde riesgo. Lo dejaría para después pero no indefinidamente: un rojo permanente enseña al equipo a ignorar los rojos.

#### 4. Cambio para que no vuelva a ocurrir

- **F1:** paso previo en el pipeline que valida el token con una llamada autenticada y falla con "token ausente o vencido", más un recordatorio de rotación antes de la expiración.
- **F2:** reintento solo de errores de red en GET, y reporte del escenario como flaky con su tasa, para verlo sin que rompa la ejecución.
- **F3:** guardar el email generado en el contexto y reutilizar esa misma variable en el segundo POST; añadir un escenario explícito para la variante de mayúsculas.
- **F4:** afirmar el comportamiento real (200 tras borrar) y etiquetarlo como limitación conocida; la verificación de borrado real, contra un mock.

#### 5. Mensaje al equipo

> Nightly #142: 44 de 48 en verde; los 4 rojos están analizados y ninguno es un defecto del producto.<br>
> F1 (GoRest 401): el token de CI falta o venció; lo renuevo hoy, es lo que más cobertura nos quita.<br>
> F3 (duplicado 201): el test envía el email con otra capitalización; lo corrijo hoy.<br>
> F2 (timeout): intermitencia del API, 3 de 20; añado reintento de red y lo dejamos medido.<br>
> F4 (delete 404): FakeStore no persiste borrados; ajusto la expectativa. Aviso cuando la ejecución quede en verde.

### Caso 3. Decisión de release con datos

#### 1. Recomendación

**Go condicionado: liberar hoy sin los 3 PRs de pagos; no-go para pagos. Decisión final a las 16:00.**

Los tres datos que más pesan:

1. **Cobro duplicado reproducible 3 de 3 veces** en QA, en el flujo de pago: no es intermitente y el daño es dinero del cliente.
2. **3 de los 14 PRs tocan el módulo de pagos:** son el origen más probable, hipótesis que confirmo repitiendo la prueba sobre la versión de producción.
3. **Antecedente:** un defecto similar costó 38 tickets y 1 rollback.

Si a las 16:00 los 3 PRs están revertidos o apagados con un feature flag y la regresión de pagos pasa, se cumple el compromiso sin exponer pagos. Si lo que el cliente espera depende de esos 3 PRs, recomiendo no-go: cobrarle dos veces a ese cliente también pierde la cuenta.

#### 2. Evidencia para resolver el desacuerdo con Desarrollo

La pregunta objetiva no es "quién reintenta" sino "¿el servidor cobra dos veces ante dos peticiones de la misma orden?". Antes de las 17:00:

- **Reproducir sin el test:** con `curl` o Postman, enviar el pago, provocar el timeout (un proxy que retrase la respuesta) y reenviar la misma petición a mano. Si hay dos cobros, el test no es la causa.
- **Datos a pedir:** en la base de QA, número de cobros por id de orden; en los logs, si ambas peticiones llevan la misma clave de idempotencia y qué hizo el servidor con la segunda.
- **Comparar con la versión actual de producción:** mismo experimento. Si allí no duplica, es una regresión de los 3 PRs.
- **¿Ocurre en producción?** Tasa de timeouts del endpoint de pago en el último mes, y si la app, el SDK o el gateway reintentan automáticamente. El usuario "no reintenta así", pero un doble clic o un reintento de red móvil sí.

Si el servidor deduplica, Desarrollo tiene razón y corrijo el test. Si no, es un defecto, lo dispare quien lo dispare.

#### 3. Los 9 intermitentes y los 5 de severidad baja

- **Los 5 de severidad baja no entran en la decisión.** Formato de fechas y columnas desalineadas no causan daño; se documentan como problemas conocidos y van al backlog.
- **Los 9 intermitentes no cuentan como evidencia ni a favor ni en contra:** con más del 30 % de fallos históricos, un rojo suyo no informa nada. Solo haría una verificación: si alguno cubre pagos, lo reejecuto tres veces o lo pruebo a mano hoy, porque ahí no puedo permitirme un punto ciego.

Sí entran en la conversación como riesgo de proceso: 9 tests que no informan y una exploratoria al 60 % significan que la confianza real es menor que "296 de 312". Y sacarlos del debate evita que 14 fallos menores diluyan los 2 que importan.

#### 4. Si el negocio decide liberar de todas formas

**Mitigaciones:**

1. **Técnica:** desactivar el reintento automático del pago, o poner una guarda en el servidor que rechace un segundo cobro de la misma orden en una ventana corta (clave de idempotencia).
2. **Técnica:** liberación gradual, primero solo para el cliente del compromiso o un porcentaje pequeño, con una alerta que detecte dos cobros del mismo usuario y monto en pocos minutos.
3. **De proceso:** conciliación de cobros cada hora las primeras 48 horas, soporte avisado con un procedimiento de reembolso listo, y un responsable de guardia con autoridad para revertir.

**Condición de rollback:** un solo cobro duplicado confirmado en producción, o una tasa de errores de pago por encima de la línea base actual. La decisión y el riesgo aceptado quedan por escrito, con nombre de quien decide.

### Caso 4. Estrategia y ROI con números

#### 1. Punto de equilibrio

```
Ahorro por release        = 60 % × 32 h            = 19,2 h
Mantenimiento por release                          =  4,0 h
Ahorro neto por release   = 19,2 − 4               = 15,2 h
Punto de equilibrio       = 160 h / 15,2 h         = 10,5 → 11 releases
En tiempo                 = 11 × 2 semanas         = 22 semanas ≈ 5 meses
```

Ese es el equilibrio contado **desde que la automatización está completa**. Con el plan de 90 días, la cobertura crece durante los primeros 6 releases y el ahorro llega por partes:

```
Releases 1–6 (cobertura 10 % → 60 %)  ahorro bruto 67,2 h − mantenimiento 14 h  = 53,2 h
Faltan para cubrir la inversión       160 − 53,2                                = 106,8 h
Releases adicionales a 15,2 h         106,8 / 15,2 = 7,03                       → 8 más
Equilibrio desde el inicio            release 14 ≈ 28 semanas                   ≈ 6,5 meses
Primer año (26 releases)              53,2 + 20 × 15,2 − 160                    ≈ 197 h netas
```

**Supuestos:**

- Cubrir el 60 % de la regresión ahorra el 60 % de sus horas (el esfuerzo es proporcional).
- Durante la construcción la cobertura sube de forma lineal (10 % por release) y el mantenimiento crece con ella.
- No cuento la reducción de defectos escapados. Hoy cuestan 4 × 8 h = 32 h por release; si la automatización evitara solo 1 de los 4 (8 h), el ahorro neto sería 23,2 h y el equilibrio bajaría a 7 releases (14 semanas, unos 3,2 meses) desde que la automatización está completa.
- La hora de QA y la de desarrollo valen lo mismo.

#### 2. Plan de 90 días

Son unos 6 releases. No se frena la entrega: la regresión manual sigue y se reduce a medida que la automatización la reemplaza.

| Días  | Qué se automatiza                                                                          | Reparto del tiempo de QA                         |
| ----- | ------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| 1–30  | Base del framework y pipeline; smoke de los flujos críticos (login, pago, alta) vía API    | 70 % manual, 30 % automatización                 |
| 31–60 | Regresión de los módulos donde escaparon los ~4 defectos por release y los más repetitivos | 60 % / 40 %                                      |
| 61–90 | Hasta el 60 % de la regresión; ejecución en cada PR y nocturna                             | 50 % / 50 %, con la regresión manual ya reducida |

**Qué se automatiza primero:** lo estable, repetido en cada release y de alto impacto, y por API antes que por interfaz, porque es más rápido y menos frágil.

**Qué no se automatiza todavía:** funcionalidades que están cambiando (se reescribirían), casos que se ejecutan rara vez, validación visual y pruebas exploratorias, que siguen siendo manuales porque ahí es donde una persona encuentra lo inesperado.

Los desarrolladores participan: escriben tests de sus cambios nuevos, para que la cobertura no dependa solo de 2 QAs.

#### 3. Cuatro métricas

| Métrica                                     | Línea base                                               | Meta a 90 días             |
| ------------------------------------------- | -------------------------------------------------------- | -------------------------- |
| Horas de regresión manual por release       | 32 h                                                     | 13 h (el 40 % restante)    |
| Cobertura automatizada de la regresión      | ~5 %                                                     | 60 %                       |
| Defectos escapados a producción por release | ~4                                                       | 2 o menos                  |
| Tiempo de feedback sobre un cambio          | Hasta 2 semanas (se detecta en la regresión del release) | Menos de 15 min en cada PR |

Como control de calidad de la propia suite: tasa de flakiness por debajo del 2 %. _Supuesto:_ la línea base del tiempo de feedback es estimada, porque hoy no hay pipeline que lo mida.

#### 4. Respuesta al líder

> Hoy la regresión manual nos cuesta 32 horas en cada release, y además se nos escapan unos 4 defectos que cuestan otras 32 en corregir.<br>
> Automatizar el 60 % requiere 160 horas una sola vez y se paga sola en unos 6 meses y medio desde que empezamos.<br>
> Después recuperamos unas 15 horas por release, cerca de 200 en el primer año, para probar lo nuevo.<br>
> No frenamos entregas: lo hacemos en 90 días, empezando por pagos y los flujos que más fallan.<br>
> Las pruebas manuales son rápidas hoy; el problema es que hay que repetirlas 26 veces al año y cada vez con más producto.

---

## 9. Fuera del alcance pedido

El enunciado no pide lo siguiente. Lo añadí porque mejora la confianza en la suite, y lo separo aquí para que sea fácil distinguir lo obligatorio de lo extra.

| Extra                                                            | Por qué                                                                                                                                                                                   |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 28 escenarios de seguridad (`Features/security/`)                | Una API con login no está probada si solo se prueba el camino feliz: token ausente, inválido o alterado, acceso anónimo a datos ajenos, cabeceras de transporte y hallazgos documentados. |
| Escenarios de UTF-8 (`@encoding`)                                | Nombres con tildes, otros alfabetos y emoji son un fallo típico con datos reales.                                                                                                         |
| Prueba de recorrido de usuario en k6 (`journey-test-shopper.js`) | Mide lo que espera un usuario en un flujo completo (login → catálogo → producto → carrito): 1,3 s en local, con el login como paso más lento.                                             |
| Limpieza automática de datos del estrés                          | Una prueba no debe dejar unos 1 000 usuarios en una cuenta compartida.                                                                                                                    |
| Orden aleatorio de ejecución                                     | Demuestra que los escenarios son independientes.                                                                                                                                          |
| Ambiente `prod` de solo lectura (`@write`)                       | Hace imposible escribir datos de prueba en producción por error.                                                                                                                          |
| ESLint, Prettier y tests unitarios de los helpers                | El código de pruebas también es código; el enmascarado de secretos merece su propio test.                                                                                                 |
| Detección del bloqueo anti-bots en k6                            | Evita publicar números falsos cuando el filtro rechaza al generador de carga.                                                                                                             |
