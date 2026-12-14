# Prueba Técnica QA Automation

## 1. Descripción del proyecto

Automatización de APIs con **Playwright + Cucumber + TypeScript**, pipeline de CI/CD en **GitHub Actions** y pruebas de performance con **k6**, sobre [FakeStoreAPI](https://fakestoreapi.com/) y [GoRest](https://gorest.co.in/).

Cucumber es el runner y Playwright se usa únicamente como cliente HTTP (`request.newContext()`). El reporte es el HTML de Cucumber (`@cucumber/html-formatter`). El código, los escenarios y los commits están en inglés; este documento, en español como el enunciado.

```
Features/            Escenarios Gherkin: fakestore/, gorest/ y security/
StepsDefinitions/    Steps: traducen Gherkin a llamadas de los API Objects
PageObject/Api/      API Objects: uno por recurso; BaseApi concentra el CRUD
Utilities/           Cliente HTTP, configuración por ambiente, logger, JSON Schemas, contexto y hooks
performance/         k6: tests/, config/thresholds.js, utils/helpers.js, results/
.github/workflows/   api-tests.yml y performance-tests.yml
```

**Cobertura: 134 escenarios, todos `Scenario Outline` con `Examples`.**

| Bloque            | Escenarios | Qué cubre                                                                                                       |
| ----------------- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| FakeStore         | 93         | Todos los endpoints de Products, Carts, Users y Auth: listar, por id, crear, PUT, PATCH y DELETE, con negativos |
| GoRest            | 13         | Flujo E2E (crear → actualizar email → consultar → duplicado 422), validaciones 422, 404 y UTF-8                 |
| Seguridad (extra) | 28         | Autenticación, autorización, cabeceras y hallazgos de ambas APIs                                                |

Cada escenario valida status, cabeceras cuando aplica, contrato por JSON Schema (campos obligatorios, tipos, `id > 0`) y, al crear o actualizar, que lo recibido coincide con lo enviado.

**Comportamiento real de las APIs.** El enunciado pide validar el comportamiento real, así que antes de escribir los tests exploré ambas APIs:

- FakeStore es un mock que no persiste nada: un id inexistente responde `200` con cuerpo vacío, `POST {}` responde `201`, y `DELETE` devuelve el recurso sin borrarlo. Los negativos afirman eso y lo marcan como limitación conocida.
- GoRest distingue mayúsculas en el email, responde `Authentication failed` sin token e `Invalid token` con un token inválido, y limita a 300 llamadas por minuto por token (`429`).

**Evidencia de ejecución**

| Qué                                        | Enlace                                                                                                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pull request (`@smoke`, 39 escenarios)     | [ejecución](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49153251435)                                                               |
| Merge a `develop` (`@regression`, 134)     | [ejecución](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49169345544)                                                               |
| Merge a `main` (`@smoke`, 39)              | [ejecución](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49169448770)                                                               |
| Nightly (`@regression`, 134)               | [ejecución](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49090058575)                                                               |
| Performance: load, spike, journey y stress | [ejecución](https://github.com/cgonzalez21/kashio-qa-automation/actions/runs/49173149575)                                                               |
| Reporte HTML de Cucumber                   | Artefacto `cucumber-report-run-…` de cada ejecución de [API Tests](https://github.com/cgonzalez21/kashio-qa-automation/actions/workflows/api-tests.yml) |
| Resultados de k6                           | Artefacto `performance-results-run-…` y carpeta [`performance/results/`](performance/results)                                                           |

## 2. Instalación y ejecución

**Requisitos:** Node.js 22 o superior (hay un `.nvmrc`) y, para performance, [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/).

```bash
nvm use                 # Node 22
npm ci                  # dependencias exactas del lockfile
cp .env.example .env    # y completar GOREST_TOKEN
```

El token se genera en GoRest con permiso sobre la API v2. El archivo `.env` está en `.gitignore`. En CI, el token es el GitHub Secret `GOREST_TOKEN`.

| Comando                                                             | Qué hace                                        |
| ------------------------------------------------------------------- | ----------------------------------------------- |
| `npm test`                                                          | Suite completa                                  |
| `npm run test:smoke` / `test:regression`                            | Por nivel                                       |
| `npm run test:fakestore` / `test:gorest`                            | Por API                                         |
| `npm run typecheck` / `lint` / `test:unit`                          | Verificaciones estáticas y tests unitarios      |
| `npm run perf:load` / `perf:stress` / `perf:spike` / `perf:journey` | Pruebas de k6                                   |
| `npm run perf:cleanup`                                              | Borra los usuarios que crea la prueba de estrés |

Variables opcionales: `TEST_ENV=staging TAGS="@regression and not @gorest" PARALLEL=4 RETRY=1 npm test`. El reporte queda en `reports/cucumber-report.html`, con request y response de cada step y los secretos enmascarados.

## 3. Decisiones técnicas

| Decisión                                                      | Por qué                                                                                                                                                     |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Un único cliente HTTP sobre `APIRequestContext`               | Un solo lugar para logging, timeouts, reintentos y enmascarado de secretos; los API Objects no repiten nada de eso.                                         |
| `BaseApi` abstracta con el CRUD                               | Products, Carts, Users y GoRest Users heredan el CRUD y solo añaden sus endpoints propios. `AuthApi` no hereda porque no es un recurso CRUD.                |
| Steps de CRUD genéricos con el tipo `{resource}`              | Un mismo step sirve a productos, carritos y usuarios; añadir un recurso no requiere steps nuevos.                                                           |
| Payloads construidos desde las tablas del feature             | Todos los datos de prueba viven en el feature; los steps no tienen datos fijos.                                                                             |
| Estado solo en el contexto de Cucumber (`World`)              | Cada escenario tiene el suyo, sin variables globales, así que la suite corre en paralelo y en orden aleatorio.                                              |
| Reintento solo de errores de red y solo en GET, PUT y DELETE  | Repetir un POST podría crear datos dos veces. Un status inesperado nunca se reintenta: es un resultado, no una falla de red.                                |
| Negativos que afirman el comportamiento real                  | El enunciado pide validar el comportamiento real del API; donde FakeStore responde distinto a lo esperable, el test lo afirma y lo documenta.               |
| Escenarios `@finding`                                         | Afirman una debilidad que existe hoy: pasan mientras exista y fallan el día que se corrija, que es la señal para convertirlos en una verificación positiva. |
| Configuración por ambiente en archivos, secretos en variables | Lo que cambia por ambiente está versionado; los secretos nunca están en archivos.                                                                           |
| Ramas `develop` y `main` con pull requests                    | Cada cambio entra por PR a `develop` con regresión completa y se promueve a `main`, que solo recibe código ya probado.                                      |

---

## 4. Parte 1 — Preguntas

### 1. ¿Qué aspectos mejorarías en tu solución si tuvieras más tiempo?

Haría:

- **Contratos generados desde OpenAPI**, en lugar de JSON Schemas escritos a mano, para detectar cambios de contrato sin mantenerlos.
- **Un mock para lo que la API real no permite probar.** FakeStore no persiste, así que "crear y luego leer" o "borrar y obtener 404" no se pueden verificar; con WireMock esos flujos serían deterministas.
- **Historial de reportes** con Allure o ReportPortal, para ver tendencias entre ejecuciones.
- **Acciones de GitHub fijadas por hash** y actualizadas con Dependabot.
- **Una imagen Docker** con Node y k6, para ejecutar todo con un comando.
- **Carga distribuida** con k6-operator si hiciera falta más de un generador.

### 2. ¿Cómo parametrizarías el test para ejecutarlo en distintos ambientes?

Implementé un archivo JSON por ambiente en [`Utilities/environments/`](Utilities/environments), elegido con `TEST_ENV`. Añadir un ambiente es añadir un archivo, sin tocar código, y un valor desconocido falla al arrancar con la lista de valores válidos.

| Ambiente  | Estrategia                                   | Configuración                  |
| --------- | -------------------------------------------- | ------------------------------ |
| `dev`     | Feedback rápido mientras se desarrolla       | Timeout de 10 s y 1 reintento  |
| `qa`      | Regresión completa; valor por defecto        | Timeout de 15 s y 2 reintentos |
| `staging` | Regresión completa como ensayo de producción | Igual que `qa`                 |
| `prod`    | **Solo lectura**                             | `tagFilter: "not @write"`      |

Para `prod` etiqueté con `@write` los 32 outlines que crean, modifican o borran datos (77 escenarios). El filtro del ambiente se combina con los tags pedidos, así que una ejecución puede reducirse pero nunca ampliarse: en `prod` corren 57 de 134.

Además, una variable de entorno (`GOREST_BASE_URL`, por ejemplo) tiene prioridad sobre el archivo, y los secretos nunca están en los archivos. Hoy las URLs coinciden en los cuatro ambientes porque cada API pública tiene un solo host; en un proyecto real cada archivo apuntaría a su host, y haría un GitHub Environment por ambiente con su propio secret y aprobación obligatoria en `prod`.

### 3. Si manejaras datos sensibles para pruebas (tokens, passwords), ¿cómo lo gestionarías?

Implementé para proteger los datos sensibles:

- **Local:** `.env` cargado con `dotenv` y excluido en `.gitignore`; el repo solo tiene `.env.example`, sin valores.
- **CI:** el token es un GitHub Secret que llega al job como variable de entorno; nunca aparece en el código ni en el YAML.
- **Lectura tardía:** el token se lee solo cuando un escenario de GoRest lo necesita, y si falta el error lo dice claramente.
- **Logs y reporte:** el logger enmascara `Authorization`, `Cookie`, `Set-Cookie` y los campos `password` y `token`; el reporte muestra `Bearer ******`. Lo cubren tests unitarios, y además busqué el token literal en el reporte generado.
- **Mínimo privilegio:** el token solo tiene permiso sobre la API v2 y fecha de expiración.

Además haría: un gestor de secretos (Vault o AWS Secrets Manager) con rotación automática y escaneo de secretos en cada commit (gitleaks o GitHub secret scanning).

### 4. ¿Qué estrategia usarías para evitar flakiness y hacer los tests confiables?

Implementé para prevenir y detectar flakiness:

- **Datos únicos:** cada email de GoRest lleva timestamp y un sufijo aleatorio de faker, así que reejecuciones y ejecuciones en paralelo no chocan.
- **Independencia demostrada:** la suite corre en orden aleatorio y la semilla se imprime para reproducir una ejecución.
- **Sin estado compartido:** el `id` creado vive en el contexto de Cucumber del escenario, no en variables globales.
- **Limpieza:** cada usuario creado se registra al instante y se borra al terminar el escenario, aunque un step falle.
- **Sin esperas fijas:** ninguna llamada usa `sleep`; todas esperan su respuesta con timeout explícito.
- **Reintentos con criterio:** solo errores de red y solo en métodos idempotentes. Un POST nunca se reintenta, porque podría crear datos dos veces.
- **El flaky se mide, no se esconde:** en CI un escenario fallido se reintenta una vez; si pasa al segundo intento queda reportado como flaky, con su tasa, en el resumen del job.

Además haría: cuarentena automática de los escenarios con flakiness alta, para que no bloqueen el merge mientras se corrigen.

### 5. ¿Cómo estructurarías la suite para separar smoke vs regression y acelerar feedback?

Implementé:

- **Tags:** `@smoke` marca el camino crítico de cada recurso (39 escenarios, unos 10 s) y `@regression` incluye todo (134). Otros tags recortan por API (`@fakestore`, `@gorest`), por tipo (`@negative`, `@security`) o por efecto (`@write`).
- **Cuándo corre cada uno:** pull request → smoke; merge a `develop` → regresión; merge a `main` → smoke; nightly → regresión.
- **Paralelismo:** 4 workers en CI, posible porque los escenarios son independientes. La regresión completa tarda unos 20 s.
- **Priorización:** lo más barato va primero en el pipeline (tipos, lint, tests unitarios) y falla antes de gastar llamadas de red.

Si la suite creciera, haría: dividir la regresión en jobs por API con una matriz y mantener el smoke por debajo de un minuto como regla.

---

## 5. Parte 2 — Preguntas de CI/CD

Workflow: [`.github/workflows/api-tests.yml`](.github/workflows/api-tests.yml). La evidencia de cada disparador está en la [sección 1](#1-descripción-del-proyecto).

### 1. ¿Cómo harías para ejecutar solo Smoke en PR y Regression nightly?

Implementé un solo workflow que elige los tags según el evento y la rama:

```bash
case "$EVENT_NAME:$BRANCH" in
  workflow_dispatch:*) tags="$REQUESTED_TAGS" ;;   # lo que pida quien lo lanza
  pull_request:*)      tags="@smoke" ;;            # feedback rápido antes del merge
  push:main)           tags="@smoke" ;;            # confirma la promoción a main
  *)                   tags="@regression" ;;       # merge a develop y nightly
esac
```

| Momento      | Rama       | Tags          | Por qué                                                                  |
| ------------ | ---------- | ------------- | ------------------------------------------------------------------------ |
| Pull request | cualquiera | `@smoke`      | Feedback en segundos antes de fusionar                                   |
| Merge        | `develop`  | `@regression` | Es la rama de integración: cada cambio se prueba completo                |
| Merge        | `main`     | `@smoke`      | El código ya pasó la regresión en `develop`                              |
| Nightly      | `main`     | `@regression` | Regresión diaria de lo liberado; detecta cambios en las APIs sin commits |

El nightly usa el cron `17 5 * * *`: GitHub siempre lo ejecuta sobre la rama por defecto, no garantiza la hora exacta y el minuto 0 es el más congestionado, por eso uso el 17. Elegí un workflow en lugar de dos para no duplicar instalación, reporte y resumen; lo separaría si los jobs empezaran a diferir.

### 2. ¿Cómo manejarías variables sensibles (token GoRest) sin exponerlas en el repo?

Implementé:

- **GitHub Secret:** el token llega al job como variable de entorno y GitHub lo enmascara en los logs.
- **Local:** `.env` ignorado por git; el repo solo tiene `.env.example`.
- **Reporte limpio:** el logger enmascara el token antes de escribir el reporte que se publica como artefacto.
- **Workflow endurecido:** los inputs manuales pasan por variables de entorno y no se interpolan en el script, para evitar inyección de comandos; y `permissions: contents: read` impide que el job escriba en el repo.

Además haría: un secret por GitHub Environment con aprobación obligatoria para `prod`, rotación periódica del token y escaneo de secretos en cada pull request.

### 3. ¿Qué harías si el pipeline falla por intermitencia del API externo?

Implementé para mitigarlo:

- **Reintento de red** en el cliente HTTP: errores de conexión en GET, PUT y DELETE, con pausa creciente.
- **Reintento del escenario** en CI: el que pasa al segundo intento queda marcado como flaky, no oculto.
- **Timeouts explícitos:** 15 s por petición y 15 min por job, para que un API colgado no bloquee el pipeline.
- **Resumen que separa fallos de flaky:** si la tasa de flakiness sube, el problema es el API o la red, no el código.

Además haría:

- **Circuit breaker:** una verificación de salud antes de la suite; si el API está caído, el job termina como "API no disponible" en lugar de reportar decenas de fallos falsos.
- **Mock para lo crítico:** los tests que bloquean un merge no deberían depender de un tercero; los correría contra un mock y dejaría el API real para el nightly.

### 4. ¿Cómo versionarías y almacenarías evidencias (reportes, logs) para auditoría?

Implementé:

- **Artefacto por ejecución** con nombre `cucumber-report-run-<número>-<sha>`: el número y el commit identifican qué código produjo cada evidencia. Retención de 30 días.
- **Trazabilidad:** el reporte incluye cada request y response con su duración; el resumen del job registra ambiente, tags y resultados.
- **Resultados de k6** versionados en `performance/results/` y también como artefacto.

Para una auditoría real haría: publicar los reportes en almacenamiento duradero e inmutable (S3 con bloqueo de objetos) bajo `ambiente/fecha/run-sha/`, con la retención que exija la norma aplicable, y usar Allure o ReportPortal para el historial navegable.

### 5. ¿Qué métricas incorporarías (tiempo, estabilidad, flakiness rate) y dónde las verías?

Implementé en el resumen de cada ejecución ([`scripts/write-job-summary.js`](scripts/write-job-summary.js)):

| Métrica                                | Para qué sirve                                           |
| -------------------------------------- | -------------------------------------------------------- |
| Escenarios totales, pasados y fallidos | Estado de la ejecución                                   |
| Flaky y tasa de flakiness              | Estabilidad: si sube, se investiga antes de normalizarse |
| Tiempo de ejecución                    | Detectar que la suite o el API se vuelven lentos         |

Además incorporaría, con historial: tasa de éxito del pipeline por semana, tiempo de feedback en PR, tiempo medio de reparación de un test roto y ranking de escenarios más inestables. Las vería en un dashboard de Grafana alimentado por el JSON de Cucumber, con alertas a Slack cuando el nightly falla o la flakiness supera el 2 %.

---

## 6. Parte 3 — Performance con k6

Scripts en [`performance/tests/`](performance/tests), umbrales en [`performance/config/thresholds.js`](performance/config/thresholds.js) y workflow [`performance-tests.yml`](.github/workflows/performance-tests.yml) (manual con selector y semanal, artefacto de 30 días).

### De dónde sale el umbral de throughput

El enunciado pide derivarlo del think time. Uso la **Ley de Little**, una ley general de los sistemas con colas: la concurrencia es igual al throughput por el tiempo que dura cada ciclo (`N = X × R`). En k6 la concurrencia son los VUs y cada ciclo es una petición más el `sleep`, así que:

```
throughput = VUs promedio / (latencia + think time)
VUs promedio      = (25,5 × 30 s + 50 × 60 s + 25 × 30 s) / 120 s ≈ 37,6   (las rampas cuentan)
umbral mínimo     = 37,6 / (0,5 s de P95 objetivo + 1 s) ≈ 25 req/s
```

Uso la latencia del SLO: si el throughput cae por debajo de 25 req/s, el API responde más lento de lo acordado.

**¿Y si la fórmula no aplicara?** La comprobé con la latencia media real de cada ejecución:

| Ejecución      | Latencia media | Predicho           | Medido     |
| -------------- | -------------- | ------------------ | ---------- |
| Local          | 0,23 s         | 37,6 / 1,23 = 30,5 | 30,5 req/s |
| GitHub Actions | 0,18 s         | 37,6 / 1,18 = 31,7 | 31,7 req/s |

La ley supone una petición por iteración y un `sleep` fijo, que es exactamente lo que hace el script. Si lo medido quedara por debajo de lo predicho, significaría que hay peticiones encoladas o perdidas, y lo investigaría.

### Resultados de Pruebas de Performance

**Load Test** — `GET /products`: 1 → 50 VUs en 30 s, 50 VUs por 1 min, → 0 en 30 s

|                       | Local      | GitHub Actions |
| --------------------- | ---------- | -------------- |
| VUs máximos           | 50         | 50             |
| Response time P95     | 334 ms     | 308 ms         |
| Throughput            | 30,5 req/s | 31,7 req/s     |
| Error rate            | 0 %        | 0 %            |
| ¿Pasó los thresholds? | ✅         | ✅             |

**Stress Test** — `POST /users` en GoRest: 0 → 50 → 100 → 200 VUs en 3 fases de 1 min

|                                               | Local                       | GitHub Actions                                       |
| --------------------------------------------- | --------------------------- | ---------------------------------------------------- |
| Punto de quiebre (error rate > 5 %)           | Tramo de 21–30 VUs (11,1 %) | Tramo de 21–30 VUs (30,8 %); primer 429 a los 33,5 s |
| Response time P95 de las altas exitosas (201) | 791 ms                      | 439 ms                                               |
| P95 por fase, incluidos los 429 (1 / 2 / 3)   | 753 / 733 / 746 ms          | 367 / 402 / 456 ms                                   |
| Error rate total                              | 90,3 %                      | 91,1 %                                               |
| Throughput                                    | 55,7 req/s                  | 62,3 req/s                                           |
| Usuarios creados (y borrados al terminar)     | 985                         | 1 005                                                |
| Rate limiting detectado                       | **Sí**                      | **Sí**                                               |

Comportamiento observado:

- Hasta 20 VUs no hay errores; a partir de 31 VUs el error supera el 80 %.
- **Todos los errores son `429`; no hubo ningún `5xx`.**
- La latencia de las altas exitosas se mantiene estable: el servidor no se degrada, rechaza rápido lo que excede la cuota.
- **El quiebre no es una capacidad en VUs, sino la cuota del token: 300 llamadas por minuto, unas 5 por segundo.** Con la rampa de la fase 1 y ciclos de unos 1,3 s, las peticiones acumuladas llegan a 300 hacia los 31 s con unos 26 VUs, que es lo observado. Con otra rampa cambiaría el número de VUs; lo transferible es el límite de 5 req/s.
- En el workflow, que el estrés cruce su umbral se reporta como hallazgo y no como fallo, porque ese cruce es lo que la prueba busca.

**Spike Test (opcional)** — `GET /products`: 10 VUs por 30 s, pico de 100 VUs por 30 s, 10 VUs por 1 min

| Fase                  | P95 local | P95 GitHub Actions |
| --------------------- | --------- | ------------------ |
| Base (10 VUs)         | 362 ms    | 327 ms             |
| Pico (100 VUs)        | 254 ms    | 176 ms             |
| Recuperación (10 VUs) | 328 ms    | 180 ms             |

Error rate de 0 % y thresholds cumplidos ✅. La latencia no sube durante el pico.

### Análisis y conclusiones

#### 1. ¿Qué cuellos de botella identificaste?

Identifiqué cuatro:

- **Respuesta sin comprimir (FakeStore).** La primera versión del script no pedía compresión y la lista pesaba 10,6 KB en lugar de 4,4 KB. El servidor respondía rápido, pero la descarga elevaba el P95 a 696 ms, fuera del SLO. Al pedir compresión bajó a 334 ms; ambos resultados están guardados en `performance/results/`.
- **Rate limiting (GoRest).** El límite real es la cuota de 300 llamadas por minuto por token, no la capacidad del servidor.
- **Filtro anti-bots (Cloudflare).** Ambas APIs están detrás de Cloudflare, que desde GitHub Actions respondía `403` al User-Agent por defecto de k6. Lo comprobé aislando variables: con el User-Agent por defecto, siempre `403`; con uno propio, siempre `200`.
- **Variación de red.** El P95 de la misma carga fue 116 ms en una ejecución de CI, 308 ms en otra y 334 ms desde mi equipo: parte de lo medido es la red hasta Cloudflare, no el API.

#### 2. ¿Cómo interpretaste los resultados?

Los interpreté en este orden:

1. **Error rate primero:** con muchos errores los tiempos no significan nada, porque un `429` es rápido y "mejora" el promedio.
2. **P95 y no el promedio:** el promedio esconde a los usuarios lentos.
3. **Throughput contra la Ley de Little:** si lo medido coincide con lo predicho, el sistema atiende todo lo que se le pide; si queda por debajo, hay colas o errores.
4. **Desglose del tiempo:** separar espera del servidor y descarga fue lo que reveló el problema de compresión.
5. **Por tramo, no solo el total:** en el estrés, el 90 % total no dice dónde se rompe; el desglose por VUs activos sí.

#### 3. ¿Qué mejoras propondrías?

Propondría:

- **Caché en el CDN para `GET /products`:** es un catálogo que cambia poco y hoy Cloudflare no lo cachea.
- **Compresión siempre activa y paginación por defecto**, para no devolver el catálogo completo.
- **`Retry-After` en los `429` de GoRest**, para que el cliente sepa cuánto esperar antes de reintentar.
- **Si el límite fuera la capacidad** (no fue el caso): escalamiento horizontal y optimización de consultas, decididos con datos de APM.

#### 4. ¿Cómo integrarías estas pruebas en CI/CD?

Implementé la integración en [`performance-tests.yml`](.github/workflows/performance-tests.yml):

- **Ejecución** manual con selector (`load`, `stress`, `spike`, `journey`, `all`) y semanal, los domingos.
- **Umbrales como criterio de aceptación:** en load, spike y journey, cruzar un umbral hace fallar el job; en el estrés, el cruce se reporta como hallazgo.
- **Sin solapamiento:** dos ejecuciones nunca corren a la vez, porque se distorsionarían.
- **Protecciones:** la prueba se aborta si la mayoría de peticiones fallan, y si el filtro anti-bots bloquea a k6 se reporta como "bloqueada".
- **Limpieza** de los usuarios del estrés, siempre, y **resumen** en lenguaje claro con artefacto de 30 días.

Además haría: una prueba de carga corta contra staging antes de cada release, con alerta a Slack si falla. No las pondría en cada PR: son lentas y cargan sistemas de terceros.

#### 5. ¿Qué herramientas adicionales usarías para monitoreo en producción?

Usaría:

- **APM** (Datadog, New Relic o Elastic APM), para ver en qué parte del código o de la base de datos se va el tiempo; k6 solo ve el sistema desde fuera.
- **Prometheus y Grafana** para métricas en tiempo real (latencia por percentil, errores, tráfico y saturación), con los resultados de k6 en los mismos dashboards para ver la prueba y el servidor en la misma línea de tiempo.
- **Monitoreo sintético:** el recorrido de usuario ejecutado cada pocos minutos contra producción, a muy baja carga.
- **Trazas distribuidas** (OpenTelemetry) y **alertas basadas en SLO**.

### Preguntas obligatorias (Parte 3)

#### 1. ¿Cuál fue el comportamiento de las APIs bajo carga?

- **FakeStore con carga normal (50 VUs):** estable, 0 % de errores, P95 de 308 ms en CI y 334 ms en local; cumple los tres umbrales.
- **FakeStore con pico (10 → 100 VUs):** absorbe el pico sin degradarse; el P95 del pico es igual o menor que el de la base y la recuperación es inmediata.
- **GoRest con estrés (hasta 200 VUs):** se comporta como un sistema bien protegido. Atiende sin errores hasta agotar la cuota, y después rechaza con `429` de forma rápida y constante, sin errores de servidor.

#### 2. ¿Identificaste algún cuello de botella o límite?

Sí:

- **Límite:** la cuota de GoRest de 300 llamadas por minuto (unas 5 por segundo), agotada hacia los 30 s. Es el punto de quiebre.
- **Cuello de botella:** la descarga de la respuesta sin comprimir en FakeStore (P95 de 696 ms frente a 334 ms comprimida).
- **Límite de acceso:** Cloudflare bloquea el User-Agent por defecto de k6 desde GitHub Actions.

No encontré timeouts ni degradación por carga en ninguna de las dos APIs.

#### 3. ¿Qué métricas consideras más importantes para evaluar performance?

1. **Error rate:** condiciona la lectura de todo lo demás.
2. **Latencia en percentiles (P95, P99):** la experiencia real de casi todos los usuarios.
3. **Throughput:** si suben los usuarios y el throughput se estanca, se llegó al límite.
4. **Uso de recursos** (CPU, memoria, conexiones): explica el porqué. Aquí no es observable porque las APIs son de terceros.

Y añado una quinta: la **duración de un recorrido completo**, porque el usuario no percibe endpoints sino flujos.

#### 4. ¿Cómo diferenciarías una prueba de carga vs una de estrés?

|                | Carga                                          | Estrés                                           |
| -------------- | ---------------------------------------------- | ------------------------------------------------ |
| Pregunta       | ¿Cumple los objetivos con el tráfico esperado? | ¿Dónde se rompe y cómo se comporta al romperse?  |
| Configuración  | VUs del tráfico normal, sostenidos             | VUs crecientes más allá de lo normal             |
| Umbrales       | Criterios de aceptación: deben cumplirse       | Se espera que se crucen: el cruce es el hallazgo |
| Interpretación | Cumple o no cumple el SLO                      | Capacidad máxima, forma de fallar y recuperación |

En este proyecto, la carga cumplió el SLO y el estrés encontró el límite: la cuota agotada hacia los 30 s, con un fallo controlado mediante `429`.

#### 5. ¿Qué estrategia usarías para pruebas de performance en un ambiente real?

Usaría:

- **Ambiente dedicado** y parecido a producción, nunca compartido con pruebas funcionales.
- **Datos sintéticos** con volumen realista, identificables y con limpieza automática, como hice con los usuarios del estrés. Datos reales, solo anonimizados.
- **Ventanas de ejecución** acordadas, fuera de horas pico y avisadas a los equipos.
- **Coordinación con la infraestructura de borde:** un filtro anti-bots bloquea el tráfico de prueba, como me pasó con Cloudflare. Hay que permitir al generador de carga o apuntar a un ambiente sin el filtro; si no, se mide el filtro y no el sistema.
- **Modelo de carga basado en tráfico real** (mezcla de endpoints y think times de analítica) y **observabilidad del servidor** durante la prueba.
- **En producción:** solo lectura y carga mínima, nunca estrés.

#### 6. ¿Cómo automatizarías la detección de regresiones de performance?

Implementé umbrales en el código que hacen fallar el pipeline si se incumple el SLO, y resultados versionados en `performance/results/`.

Además haría:

- **Comparación contra una línea base:** tras cada ejecución, fallar si el P95 empeora más de un 20 % respecto al promedio de las últimas ejecuciones de CI.
- **Tendencia** en una serie temporal (Prometheus o InfluxDB con Grafana), para ver degradaciones graduales que no cruzan el umbral.
- **Una prueba corta antes de cada release** y **alertas a Slack** con enlace a la ejecución.

La línea base debe salir siempre del mismo origen y de varias ejecuciones: el mismo test dio entre 116 y 308 ms en CI.

---

## 7. Parte 4 — Casos

### Caso 1. Code review de un Pull Request

#### 1. Problemas ordenados por severidad

| #   | Problema                                                                | Por qué                                                                                     |
| --- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1   | Token fijo en el código (dos veces) e impreso con `console.log`         | Queda expuesto en el historial del repo y en los logs de CI; hay que revocarlo.             |
| 2   | El primer step lee el body dos veces: `res.json()` y luego `res.text()` | El body solo se puede leer una vez; la segunda lectura lanza error y el step falla siempre. |
| 3   | El `Then` consulta el usuario sin cabecera `Authorization`              | En GoRest los usuarios creados con token son privados; sin token responde 404.              |
| 4   | Emails fijos (`test@test.com`, `otro@test.com`)                         | Desde la segunda ejecución el alta responde 422: el test solo pasa una vez.                 |
| 5   | No se valida el status de la creación                                   | Si el POST falla, `userId` queda `undefined` y el error aparece lejos de su causa.          |
| 6   | `let userId` a nivel de módulo                                          | Estado compartido: el segundo step lo sobrescribe y en paralelo es impredecible.            |
| 7   | `setTimeout` de 3 s                                                     | Espera fija: lenta cuando no hace falta e insuficiente cuando sí.                           |
| 8   | Step duplicado, URL fija, datos en el código y sin limpieza             | Cada cambio se hace dos veces, no sirve para otro ambiente y deja usuarios basura.          |

#### 2. Tres comentarios de review

> **Comentario 1 — token:** Modifiquemos el token: como está escrito en el código y además se imprime en el `console.log`, queda en el historial del repo y en los logs de CI, y cualquiera con acceso podría usarlo. Revoquémoslo en GoRest y leamos el nuevo desde `process.env.GOREST_TOKEN`. Si necesitas ayuda, apóyate en cómo lo tenemos en `.env` y en el secret del pipeline (`Utilities/config.ts`). El `console.log` lo podemos quitar: el cliente HTTP ya registra request y response con el token enmascarado.

> **Comentario 2 — email fijo:** Cambiemos el email fijo por uno generado: GoRest exige emails únicos, así que desde la segunda ejecución el alta respondería 422 y lo veríamos como un fallo intermitente en CI. Si necesitas ayuda, apóyate en `buildUniqueEmail()` de `gorestUsers.steps.ts`, que usa timestamp y faker. Aprovechemos para validar aquí el 201: si la creación falla, hoy el error aparece dos steps después y cuesta encontrar la causa.

> **Comentario 3 — `userId` y step duplicado:** Me gusta que cubras dos usuarios. Propongo dos ajustes: guardemos el id en el contexto de Cucumber en lugar de `let userId`, porque la variable del módulo se comparte entre escenarios y el segundo step la sobrescribe. Y unamos los dos steps en uno parametrizado, con los datos en un `Scenario Outline`, para que un cambio se haga una sola vez. `Features/gorest/users.feature` tiene un ejemplo; si quieres, lo vemos juntos.

#### 3. Refactor de un step, por capas (pseudocódigo)

```
FEATURE  (Features/gorest/users.feature): los datos viven aquí
  Escenario esquema: crear el usuario "<nombre>"
    Dado un email único con prefijo "<prefijo>" guardado como "email"
    Cuando creo un usuario "<nombre>", "<género>", "<estado>" con el email guardado "email"
    Entonces el status es 201
    Ejemplos: | nombre    | género | estado | prefijo   |
              | Test User | male   | active | test.user |
              | Otro User | female | active | otro.user |

STEP  (StepsDefinitions/gorestUsers.steps.ts): traduce, sin URLs ni cabeceras
  cuando "creo un usuario {nombre}, {género}, {estado} con el email guardado {clave}":
    usuario   = { nombre, género, estado, email: contexto.recuperar(clave) }
    respuesta = contexto.apiUsuarios.crear(usuario)
    contexto.respuesta = respuesta                       # estado en el contexto, no en el módulo
    si respuesta.status == 201: contexto.porLimpiar.agregar(respuesta.id)

API OBJECT  (PageObject/Api/gorest/GoRestUsersApi.ts): conoce el endpoint
  GoRestUsersApi hereda de BaseApi con ruta "/users"
  crear(usuario) = cliente.enviar(POST, "/users", usuario)

UTILITIES  (Utilities/config.ts, httpClient.ts, logger.ts): configuración y transporte
  urlBase = archivo del ambiente elegido con TEST_ENV
  token   = variable de entorno GOREST_TOKEN
  cliente.enviar(...) añade "Authorization: Bearer <token>", aplica el timeout
                      y registra request y response con el token enmascarado
```

#### 4. ¿Qué principio o patrón le enseñarías primero y por qué ese y no otro?

Le enseñaría primero **separación de responsabilidades por capas**, el Page Object Model adaptado a APIs: el feature tiene los datos, el step traduce, el API Object conoce el endpoint y Utilities conoce la configuración y los secretos. Lo elijo porque casi todas las mejoras que necesita el PR nacen de no tenerlo:

- el token está en el step porque no existe una capa de configuración;
- la URL se repite porque no hay un API Object;
- el step se duplica porque los datos viven en el código y no en el feature;
- el estado global aparece porque no se usa el contexto de Cucumber.

No empezaría por DRY, porque corrige el síntoma en este archivo pero no evita que el token, la URL y los datos reaparezcan en el siguiente step.

### Caso 2. Triage de una ejecución nocturna

#### 1. Clasificación de cada fallo

| Fallo | Categoría                       | Evidencia                                                                                                                                                                                                       |
| ----- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1    | Entorno / datos / configuración | Pasa en local con otro token y falla 3 veces seguidas en CI: cambió la credencial, no el código. GoRest responde `Authentication failed` cuando no llega token (lo verifiqué), lo que apunta a un secret vacío. |
| F2    | Intermitencia (flaky)           | 3 rojos de 20 (15 %), pasa al reejecutar y no hay response: es la conexión, no una aserción.                                                                                                                    |
| F3    | Defecto del test                | El segundo POST no envía el mismo email: `QA.User+142@mail.com` frente a `qa.user+142@mail.com`. GoRest distingue mayúsculas y responde 201: el test no prueba un duplicado.                                    |
| F4    | Limitación conocida de la API   | Falla desde que se creó y responde `200` con el producto completo: FakeStore no persiste borrados, así que el 404 nunca pudo cumplirse.                                                                         |

_Supuesto en F3:_ la regla de negocio no exige unicidad sin distinguir mayúsculas; si la exigiera, sería además un defecto del producto.

#### 2. Primera verificación concreta

- **F1:** confirmaría que el secret existe y llega al job: `gh secret list` para ver su última actualización y un paso que imprima solo la longitud de `GOREST_TOKEN`. Si es 0, falta el secret; si no, revisaría la expiración del token en GoRest.
- **F2:** compararía las horas de los 3 rojos y la duración de esa petición en los verdes, para ver si coinciden en horario o si la latencia viene subiendo.
- **F3:** revisaría con `git log -p` qué cambió hoy en el step y el feature, y repetiría el POST con el email idéntico byte a byte para confirmar el 422.
- **F4:** ejecutaría `curl -X DELETE` y luego `curl` al mismo id, y lo contrastaría con la documentación de FakeStore.

#### 3. Priorización

1. **F1 primero:** sin token no corre ningún test autenticado de GoRest, así que tapa cualquier otro defecto. Lleva 3 ejecuciones y el arreglo es barato.
2. **F3:** es nuevo de hoy y da una falsa sensación de cobertura; conviene revisarlo con el cambio fresco.
3. **F2:** molesto pero conocido; no bloquea.
4. **F4 al final:** siempre ha estado rojo y no esconde riesgo. Lo dejaría para después, pero no indefinidamente: un rojo permanente enseña al equipo a ignorar los rojos.

#### 4. Cambio para que no vuelva a ocurrir

- **F1:** un paso previo en el pipeline que valide el token con una llamada autenticada y falle con "token ausente o vencido", más un recordatorio de rotación antes de que expire.
- **F2:** reintento solo de errores de red en GET, y el escenario reportado como flaky con su tasa, para verlo sin que rompa la ejecución.
- **F3:** guardar el email generado en el contexto y reutilizar esa misma variable en el segundo POST; añadir un escenario explícito para la variante de mayúsculas.
- **F4:** afirmar el comportamiento real (200 tras borrar) como limitación conocida, y verificar el borrado real contra un mock.

#### 5. Mensaje al equipo

> Hey team! Resultados del Nightly #142: 92 % en verde (44 de 48); analicé los 4 rojos y ninguno es un defecto del producto.<br>
> Next steps: renovar el token de GoRest en CI (F1), corregir la capitalización del email en el test de duplicado (F3), añadir reintento de red para el timeout de FakeStore (F2) y ajustar la expectativa de borrado, que FakeStore no persiste (F4).<br>
> Compartiré los resultados de la próxima ejecución con estos cambios aplicados.

### Caso 3. Decisión de release con datos

#### 1. Recomendación

**Go condicionado: liberar hoy sin los 3 PRs de pagos; no-go para pagos. Decisión final a las 16:00.**

Los tres datos que más pesan:

1. **Cobro duplicado reproducible 3 de 3 veces** en QA: no es intermitente y el daño es dinero del cliente.
2. **3 de los 14 PRs tocan el módulo de pagos:** son el origen más probable, hipótesis que confirmo repitiendo la prueba sobre la versión de producción.
3. **Antecedente:** un defecto similar costó 38 tickets y 1 rollback.

Si a las 16:00 los 3 PRs están revertidos o apagados con un feature flag y la regresión de pagos pasa, se cumple el compromiso sin exponer pagos. Si lo que el cliente espera depende de esos 3 PRs, recomiendo no-go: cobrarle dos veces a ese cliente también pierde la cuenta.

#### 2. Evidencia o experimento para resolver el desacuerdo con Desarrollo

Antes de las 17:00:

- **Reproduciría sin el test:** con `curl` o Postman enviaría el pago, provocaría el timeout con un proxy que retrase la respuesta y reenviaría la misma petición a mano. Si hay dos cobros, el test no es la causa.
- **Pediría datos:** en la base de QA, el número de cobros por id de orden; en los logs, si ambas peticiones llevan la misma clave de idempotencia y qué hizo el servidor con la segunda.
- **Compararía con la versión de producción:** el mismo experimento. Si allí no duplica, es una regresión de los 3 PRs.
- **Acotaría el riesgo real:** la tasa de timeouts del endpoint de pago en el último mes y si la app, el SDK o el gateway reintentan solos. El usuario "no reintenta así", pero un doble clic o un reintento de red móvil sí.

La pregunta objetiva no es quién reintenta, sino si el servidor cobra dos veces la misma orden. Si deduplica, Desarrollo tiene razón y corrijo el test; si no, es un defecto, lo dispare quien lo dispare.

#### 3. ¿Cómo tratarías los 9 intermitentes y los 5 de severidad baja?

**No entran en la decisión de go/no-go.**

- **Los 5 de severidad baja:** formato de fechas y columnas desalineadas no causan daño; los documento como problemas conocidos y van al backlog.
- **Los 9 intermitentes:** con más del 30 % de fallos históricos, un rojo suyo no aporta información ni a favor ni en contra. Única excepción: si alguno cubre pagos, lo reejecuto tres veces o lo pruebo a mano antes de las 16:00, porque ahí no me puedo permitir un punto ciego.

**Sí los menciono en el informe de release, como riesgo aparte:** 9 tests poco confiables y una exploratoria al 60 % significan que la cobertura real es menor de lo que sugiere "296 de 312". Separarlos de la decisión evita que 14 fallos menores diluyan la discusión sobre los 2 críticos.

#### 4. Si el negocio decide liberar de todas formas

**Mitigaciones:**

1. **Técnica:** desactivar el reintento automático del pago, o una guarda en el servidor que rechace un segundo cobro de la misma orden en una ventana corta (clave de idempotencia).
2. **Técnica:** liberación gradual, primero solo para el cliente del compromiso, con una alerta que detecte dos cobros del mismo usuario y monto en pocos minutos.
3. **De proceso:** conciliación de cobros cada hora durante 48 horas, soporte avisado con un procedimiento de reembolso listo y un responsable de guardia con autoridad para revertir.

**Condición de rollback:** un solo cobro duplicado confirmado en producción, o una tasa de errores de pago por encima de la línea base actual. La decisión y el riesgo aceptado quedan por escrito, con el nombre de quien decide.

### Caso 4. Estrategia y ROI con números

#### 1. Punto de equilibrio

```
Ahorro por release        = 60 % × 32 h            = 19,2 h
Mantenimiento por release                          =  4,0 h
Ahorro neto por release   = 19,2 − 4               = 15,2 h
Punto de equilibrio       = 160 h / 15,2 h         = 10,5 → 11 releases
En tiempo                 = 11 × 2 semanas         = 22 semanas ≈ 5 meses
```

Ese es el equilibrio contado **desde que la automatización está completa**. Con el plan de 90 días la cobertura crece durante los primeros 6 releases, así que el ahorro llega por partes:

```
Releases 1–6 (cobertura 10 % → 60 %)  ahorro bruto 67,2 h − mantenimiento 14 h  = 53,2 h
Faltan para cubrir la inversión       160 − 53,2                                = 106,8 h
Releases adicionales a 15,2 h         106,8 / 15,2 = 7,03                       → 8 más
Equilibrio desde el inicio            release 14 ≈ 28 semanas                   ≈ 6,5 meses
Primer año (26 releases)              53,2 + 20 × 15,2 − 160                    ≈ 197 h netas
```

**Supuestos:**

- Cubrir el 60 % de la regresión ahorra el 60 % de sus horas.
- Durante la construcción la cobertura sube 10 % por release y el mantenimiento crece con ella.
- No cuento la reducción de defectos escapados. Si la automatización evitara solo 1 de los 4 (8 h), el ahorro neto sería 23,2 h y el equilibrio bajaría a 7 releases (unos 3,2 meses) desde que la automatización está completa.
- La hora de QA y la de desarrollo valen lo mismo.

#### 2. Plan de 90 días

Son unos 6 releases. No se frena la entrega: la regresión manual sigue y se reduce a medida que la automatización la reemplaza.

| Días  | Qué automatizo                                                                          | Reparto del tiempo de QA         |
| ----- | --------------------------------------------------------------------------------------- | -------------------------------- |
| 1–30  | Base del framework y pipeline; smoke de los flujos críticos (login, pago, alta) por API | 70 % manual, 30 % automatización |
| 31–60 | Regresión de los módulos donde escapan los defectos y de los más repetitivos            | 60 % / 40 %                      |
| 61–90 | Hasta el 60 % de la regresión, ejecutada en cada PR y en el nightly                     | 50 % / 50 %                      |

**Qué automatizo primero:** lo estable, repetido en cada release y de alto impacto, por API antes que por interfaz, porque es más rápido y menos frágil.

**Qué no automatizo todavía:** funcionalidades que están cambiando (se reescribirían), casos que se ejecutan rara vez, validación visual y pruebas exploratorias, que siguen siendo manuales porque ahí una persona encuentra lo inesperado.

Los desarrolladores escriben tests de sus cambios nuevos, para que la cobertura no dependa solo de 2 QAs.

#### 3. Cuatro métricas

| Métrica                                     | Línea base                                    | Meta a 90 días             |
| ------------------------------------------- | --------------------------------------------- | -------------------------- |
| Horas de regresión manual por release       | 32 h                                          | 13 h (el 40 % restante)    |
| Cobertura automatizada de la regresión      | ~5 %                                          | 60 %                       |
| Defectos escapados a producción por release | ~4                                            | 2 o menos                  |
| Tiempo de feedback sobre un cambio          | Hasta 2 semanas (en la regresión del release) | Menos de 15 min en cada PR |

Como control de la propia suite, la tasa de flakiness debe quedar por debajo del 2 %. _Supuesto:_ la línea base del tiempo de feedback es estimada, porque hoy no hay pipeline que lo mida.

#### 4. Respuesta al líder

> Hoy cada release consume 32 horas de pruebas manuales y aun así llegan unos 4 errores a los clientes, que cuestan otras 32 horas corregir.<br>
> Como liberamos 26 veces al año y el producto crece, ese costo aumenta con cada release.<br>
> Si invertimos 160 horas en automatizar de forma progresiva, ahorramos cerca de 200 horas el primer año sin frenar las entregas.<br>
> Y con el mismo esfuerzo de pruebas podríamos pasar de liberar cada dos semanas a liberar cada semana.

De dónde sale la última línea:

```
Regresión al año hoy         26 releases × 32 h                     = 832 h
Regresión por release        40 % manual × 32 h + 4 h mantenimiento  = 16,8 h
Con las mismas 832 h         832 / 16,8                              ≈ 49 releases al año (semanal, unos 23 más)
```

_Supuesto:_ lo que hoy limita la frecuencia de release es el esfuerzo de regresión.

---

## 8. Adicional al alcance pedido

Lo añadí porque mi experiencia me indica que una base de automatización como esta debe incluirlo.

| Adicional                                                  | Por qué                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 28 escenarios de seguridad (`Features/security/`)          | Las pruebas de seguridad son tan importantes como las de performance: una API con login no está probada si solo se prueba el camino feliz. Cubren token ausente, inválido o alterado, acceso anónimo a datos ajenos, cabeceras de transporte y debilidades documentadas.                                                    |
| Escenarios de UTF-8 (`@encoding`)                          | Nombres con tildes, otros alfabetos y emoji son un fallo típico con datos reales, por eso los considero parte de la base.                                                                                                                                                                                                   |
| Prueba de recorrido de usuario (`journey-test-shopper.js`) | Combina E2E con performance: simula a un usuario real (login → catálogo → producto → carrito) y mide cuánto espera en total, 1,1 s en CI. Al bajar al detalle por paso veo dónde se demora el sistema y dónde está el riesgo de que el cliente abandone; hoy el paso más lento es el login.                                 |
| Detección del filtro anti-bots en k6                       | Las APIs tienen delante a Cloudflare. Si el filtro bloquea a k6, las respuestas son rechazos del filtro y no del API, y la prueba mostraría errores y tiempos que no son del sistema. El script reconoce ese bloqueo, detiene la prueba y la marca como "bloqueada" para que nadie tome esos números como rendimiento real. |
| Limpieza automática de los datos del estrés                | Una prueba no debe dejar basura en un sistema compartido: el estrés crea unos 1 000 usuarios y el pipeline los borra siempre, aunque la prueba falle.                                                                                                                                                                       |
| Orden aleatorio de ejecución                               | Demuestra, y no solo afirma, que los escenarios son independientes: si uno dependiera de otro, fallaría en algún orden.                                                                                                                                                                                                     |
| Ambiente `prod` de solo lectura                            | Hace imposible escribir datos de prueba en producción por error, aunque se pidan los tags equivocados.                                                                                                                                                                                                                      |
| ESLint, Prettier y tests unitarios de los helpers          | El código de pruebas también es código. La regla clave de ESLint detecta un `await` olvidado, que haría pasar un step antes de recibir la respuesta; los tests unitarios aseguran que el enmascarado de secretos funciona.                                                                                                  |
