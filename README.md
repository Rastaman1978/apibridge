# APIBridge

[![CI](https://github.com/Rastaman1978/apibridge/actions/workflows/ci.yml/badge.svg)](https://github.com/Rastaman1978/apibridge/actions/workflows/ci.yml)

Puente de integración de APIs: consulta varias fuentes externas a la vez,
contrasta sus datos y entrega **un solo valor confiable, firmado digitalmente**,
junto con el detalle de cómo se calculó.

La idea se inspira en los oráculos de Chainlink, pero sin blockchain.

> **Proyecto estudiantil en desarrollo.** Este README distingue entre lo que ya
> funciona, lo que existe pero no está conectado y lo que falta resolver.

## Qué problema resuelve

Una aplicación que depende de una sola API se cae, o muestra un dato erróneo,
cuando esa API falla. APIBridge reduce ese riesgo:

1. Consulta varias fuentes en paralelo. Si una falla, las demás siguen.
2. Calcula la **mediana** y descarta las fuentes que se alejan del consenso.
3. Devuelve el resultado con las fuentes que participaron, las descartadas y las
   que fallaron.
4. Firma el resultado con **Ed25519**, para que cualquiera pueda verificar que
   salió de APIBridge y que nadie lo alteró.

## Ejemplo

`GET /aggregation/btc-usd` consulta CoinGecko, Binance y Coinbase y devuelve:

```json
{
  "payload": {
    "value": 48559.03,
    "method": "median",
    "participants": [
      { "source": "coingecko", "value": 48540 },
      { "source": "binance", "value": 48660.07 },
      { "source": "coinbase", "value": 48559.03 }
    ],
    "discarded": [],
    "failed": [],
    "asset": "BTC",
    "unit": "USD",
    "generatedAt": "2026-12-22T23:05:21.774Z"
  },
  "signedAt": "2026-12-22T23:05:21.774Z",
  "algorithm": "ed25519",
  "signature": "..."
}
```

Si menos de dos fuentes responden bien, responde `503` en lugar de inventar un dato.

## Estado actual

### Funciona y está conectado a un endpoint

- **Cuatro conectores** que implementan la interfaz `IConnector`: Open-Meteo,
  CoinGecko, Binance y Coinbase. Validan las respuestas externas antes de usarlas.
- **Agregación por mediana** con descarte de valores atípicos (desviación máxima
  del 2 %) y mínimo de dos fuentes.
- **Firma Ed25519** del resultado, con JSON canónico, y endpoints para consultar la
  clave pública y verificar un resultado.
- **Caché de 10 segundos** del resultado agregado (configurable con
  `BTC_CACHE_TTL_MS`). Varias peticiones simultáneas comparten una sola consulta.
- **Circuit breaker por fuente:** tras 3 fallos seguidos, la fuente se deja de
  llamar durante 30 segundos y aparece en `failed`.
- **CI en GitHub Actions:** compila y ejecuta los tests en cada push.

### Existe y está probado, pero todavía no está conectado a ningún endpoint

- **Validación de URLs contra SSRF** (`src/security`): solo https y puerto 443,
  bloqueo de `localhost`, de rangos IPv4 e IPv6 privados, de metadatos de la nube y
  de IPs disfrazadas.
- **Emisor de webhooks** (`src/webhooks`): se conecta a la IP ya validada, no sigue
  redirecciones, limita tiempo (5 s) y tamaño de respuesta (64 KB) y envía
  `Idempotency-Key`.
- **Reintentos con espera creciente** (1 s, 2 s, 4 s, tope de 30 s): reintenta ante
  errores de red, 5xx y 429, y no reintenta 4xx, 3xx ni URLs inseguras.

### Parcialmente comprobado en vivo

El emisor se probó contra `httpbin.org`: entrega real por TLS, dos redirecciones 302
sin seguir y tres URLs inseguras rechazadas. Los resultados están en el
[ADR 003](docs/adr/003-webhooks-y-ssrf.md).

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/aggregation/btc-usd` | Precio de BTC en USD, agregado y firmado |
| GET | `/signing/public-key` | Clave pública para verificar firmas |
| POST | `/signing/verify` | Verifica un resultado firmado (`{ "valid": true/false }`) |
| GET | `/connectors/open-meteo?lat=..&lon=..` | Temperatura actual (conector individual) |
| GET | `/connectors/coingecko`, `/connectors/binance`, `/connectors/coinbase` | Conectores individuales |
| GET | `/connectors/btc-usd` | Comparación temporal sin agregar ni firmar |

**Todos los endpoints son públicos y no tienen límite de peticiones.** Ver
"Problemas por resolver".

## Arquitectura

Monolito modular en NestJS. La lógica de agregación, firma, caché, circuit breaker,
validación de URLs y reintentos está separada de HTTP y de los proveedores, y por eso
se prueba con tests unitarios.

```
src/
├── connectors/    interfaz IConnector + un adaptador por API externa
├── aggregation/   mediana, descarte de atípicos y servicio que orquesta
├── signing/       firma Ed25519, verificación y clave pública
├── cache/         caché con vencimiento (TTL)
├── resilience/    circuit breaker por fuente
├── security/      validación de URLs contra SSRF
└── webhooks/      emisor de webhooks y reintentos
```

Decisiones documentadas en `docs/adr/`:

- [ADR 001](docs/adr/001-monolito-modular.md): monolito modular
- [ADR 002](docs/adr/002-firma-ed25519-y-claves.md): firma Ed25519 y gestión de claves
- [ADR 003](docs/adr/003-webhooks-y-ssrf.md): webhooks y protección contra SSRF

## Cómo ejecutarlo

Requisitos: **Node.js 24 o superior**, Git y Docker Desktop.

```bash
git clone https://github.com/Rastaman1978/apibridge.git
cd apibridge

# Base de datos y Redis
cp .env.example .env          # en Windows: Copy-Item .env.example .env
docker compose up -d

# API
cd apps/api
npm install
```

Crea `apps/api/.env` con la URL de la base de datos (la misma contraseña que
pusiste en el `.env` de la raíz):

```
DATABASE_URL="postgresql://apibridge:TU_CONTRASEÑA@localhost:5432/apibridge"
```

Genera el par de claves de firma, una sola vez, y copia las dos líneas que
imprime en `apps/api/.env`:

```bash
node scripts/generate-keys.js
```

Aplica la migración y arranca:

```bash
npx prisma migrate dev
npm run start:dev
```

Prueba en el navegador: `http://localhost:3000/aggregation/btc-usd`

## Tests

```bash
npm test
```

74 tests en 10 suites: agregación, servicio de agregación con conectores simulados,
caché, circuit breaker, firma, validación de URLs, emisor de webhooks y reintentos.
Los tests no usan internet ni tu `.env`.

## Problemas por resolver

Ordenados por prioridad.

### 1. Seguridad: lo que impide exponer el servicio

- [ ] **No hay autenticación.** Todos los endpoints son públicos. Hay que añadir API
      keys guardadas solo como hash, antes de exponer cualquier endpoint de webhooks.
- [ ] **No hay límite de peticiones.** Las peticiones pueden provocar llamadas a APIs
      externas, y alguien podría agotar sus cuotas gratuitas.
- [ ] **Los endpoints individuales de conectores** (`/connectors/*`) no usan caché y
      conviene retirarlos o protegerlos.
- [ ] **No hay validación global de entradas,** ni cabeceras de seguridad (helmet),
      ni política de CORS.
- [ ] **La clave privada de firma vive en una variable de entorno.** Es adecuado para
      un MVP, no para producción. No hay rotación ni identificador de clave (`kid`).
      Ver ADR 002.
- [ ] **La clave pública la sirve el mismo servidor.** Debería publicarse también por
      un canal independiente.
- [ ] **Dependencias:** `npm audit` reporta vulnerabilidades que no se han revisado,
      y no hay escaneo automático configurado (por ejemplo, Dependabot).

### 2. Funcionalidad: lo que está a medias

- [ ] **Los webhooks no están conectados.** Faltan el modelo de destinos en
      PostgreSQL, los endpoints para registrarlos y el envío del resultado firmado.
- [ ] **Los reintentos esperan en el mismo proceso que los llama.** Para usarlos desde
      un endpoint hay que moverlos a una cola en segundo plano (Redis ya está en el
      `docker-compose`, pero no se usa).
- [ ] **Falta un límite de destinos por cliente** y una política de retención del
      historial de entregas.
- [ ] **El emisor usa solo la primera dirección resuelta** y no prueba con las demás.
- [ ] **Solo existe el par BTC/USD.** No hay definición genérica de trabajos, ni
      programación periódica, ni disparo por variación del valor.
- [ ] **Binance cotiza en USDT, no en USD.** Es casi equivalente, pero no está
      documentado en un ADR.
- [ ] **La base de datos casi no se usa.** Solo existe el modelo `Connector`, y ningún
      endpoint lo lee ni lo escribe.

### 3. Escalabilidad

- [ ] **La caché y el estado de los circuit breakers están en memoria.** Con más de
      una instancia, cada una tendría los suyos. Habría que moverlos a Redis.
- [ ] **No hay `Dockerfile` de la API,** solo el `docker-compose` de Postgres y Redis,
      y tampoco hay despliegue en la nube.

### 4. Calidad y pruebas

- [ ] **Los conectores no tienen tests propios.** Falta probar cómo interpretan
      respuestas válidas, vacías y mal formadas.
- [ ] **Faltan tests de los endpoints** (pruebas extremo a extremo).
- [ ] **No hay `/health`,** ni logs estructurados, ni métricas.
- [ ] **Sigue sin probarse:** DNS rebinding real, receptores con certificados
      inválidos, receptores muy lentos o que cortan a mitad, y un receptor que
      verifique la firma del sobre.
- [ ] **Los tests usan `--experimental-vm-modules`,** que muestra advertencias al
      ejecutarlos.

### 5. Terceros y normativa

- [ ] **No se han verificado los términos de uso ni los límites** de las capas
      gratuitas de las APIs usadas. Cambian con frecuencia, y algunas bloquean
      ciertas regiones.
- [ ] **No está documentado el cumplimiento de la Ley 1581 de 2012 (Habeas Data):**
      registro de auditoría sin datos personales y exportación de datos.

### 6. Presentación

- [ ] Panel web mínimo que muestre el valor actual, las fuentes y su estado.
- [ ] Colección de Postman o archivo OpenAPI.
- [ ] Diagramas de arquitectura y del modelo de datos.

## Licencia

MIT
