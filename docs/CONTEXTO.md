# APIBridge: contexto para retomar el proyecto

Actualizado: 30/12/2026. Repositorio: https://github.com/Rastaman1978/apibridge

## 1. Qué se quiere

Proyecto estudiantil para GitHub: una API en la nube que aporte valor, segura con los
datos, fácil de mantener, escalable y con buena arquitectura. Es un puente entre APIs
al estilo Chainlink (sin blockchain): consulta varias fuentes, calcula la mediana y
entrega un resultado firmado. Empieza con fuentes gratuitas y debe poder integrar
fuentes de pago después.

## 2. Cómo trabajar con el autor

- Paso a paso: un solo paso por mensaje.
- Revisar lo que él pega antes de continuar, sin asumir.
- Dar el comando completo, con la carpeta, para copiar con el botón (PowerShell).
- Antes de cada commit, `git status` no debe mostrar ningún `.env`.
- Tiene otro laboratorio en Docker (Wazuh): no apagarlo, borrarlo ni ejecutar `prune`.

## 3. Entorno

- Windows, PowerShell, VS Code, Docker Desktop. Proyecto en `C:\dev\apibridge`.
- Node 24 (obligatorio), NestJS 12 con CommonJS y Jest, Prisma 6.19.3 (no subir a 8 rc).
- `.env` raíz: Postgres y Redis. `apps/api/.env`: `DATABASE_URL` y claves de firma.

Arrancar, con Docker Desktop abierto:

```powershell
cd C:\dev\apibridge
docker compose up -d
cd apps\api
npm run start:dev
```

## 4. Hecho

- Conectores Open-Meteo, CoinGecko, Binance y Coinbase (`IConnector`).
- `GET /aggregation/btc-usd`: mediana, descarte sobre 2 %, mínimo 2 fuentes, 503 si no alcanza.
- Firma Ed25519, `/signing/public-key` y `/signing/verify`.
- Caché de 10 s y circuit breaker por fuente (3 fallos, 30 s).
- Validación anti SSRF, emisor de webhooks y reintentos (sin conectar a endpoints).
- CI en GitHub Actions, ADR 001 a 003 y README con los problemas abiertos.
- 74 tests en 10 suites según las ejecuciones locales.

## 5. Estado

Reintentos (`d6cbdf5`) y README (`c241b6f`) subidos. Falta revisar que el CI de esos
commits haya salido en verde.

## 6. Problemas resueltos

- Jest no cargaba `@nestjs/testing` (solo ESM): pasar a Node 24.
- `Cannot find module` por `dist` incompleto: borrar `dist` y
  `tsconfig.build.tsbuildinfo`, y recompilar.
- `prisma.config.ts` impedía leer `.env`: se eliminó.
- Disco C: lleno: se quitó la hibernación y la caché de Gradle.

## 7. A tener en cuenta

- El disco virtual de Docker pesa unos 239 GB y no se pudo compactar. Recrearlo
  borraría todos los volúmenes: no hacerlo sin permiso.
- Binance cotiza en USDT, no en USD.

## 8. Pendiente, en orden

1. Revisar el CI.
2. Modelo Prisma para destinos de webhook en PostgreSQL (propuesto, por confirmar).
3. Autenticación con API key guardada como hash y límite de peticiones.
4. Endpoints de webhooks, con límite de destinos.
5. Cola en segundo plano con Redis y retención del historial.
6. El resto está en "Problemas por resolver" del README.

## Actualizacion 02/01/2027
- Hecho: ApiClient y WebhookDestination, API keys con hash, guard, script create-client.
- Endpoints /webhooks (registrar, listar, borrar) protegidos y probados. 88 tests.
- Falta: enviar el resultado firmado a los destinos (con cola), limite de peticiones, revisar el CI en GitHub.

- 02/01/2027: POST /webhooks/deliver envia el resultado firmado (un intento por destino). Probado con httpbin. Falta: cola con reintentos y limite de peticiones.

- 02/01/2027: limite de 60 peticiones por minuto por IP, en memoria. Falta: cola con reintentos.
