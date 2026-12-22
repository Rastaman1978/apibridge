# APIBridge

[![CI](https://github.com/Rastaman1978/apibridge/actions/workflows/ci.yml/badge.svg)](https://github.com/Rastaman1978/apibridge/actions/workflows/ci.yml)

Puente de integración de APIs: consulta varias fuentes externas a la vez,
contrasta sus datos y entrega **un solo valor confiable, firmado digitalmente**,
junto con el detalle de cómo se calculó.

La idea se inspira en los oráculos de Chainlink, pero sin blockchain.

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

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/aggregation/btc-usd` | Precio de BTC en USD, agregado y firmado |
| GET | `/signing/public-key` | Clave pública para verificar firmas |
| POST | `/signing/verify` | Verifica un resultado firmado (`{ "valid": true/false }`) |
| GET | `/connectors/open-meteo?lat=..&lon=..` | Temperatura actual (conector individual) |
| GET | `/connectors/coingecko`, `/binance`, `/coinbase` | Conectores individuales |
| GET | `/connectors/btc-usd` | Comparación temporal sin agregar ni firmar |

## Arquitectura

Monolito modular en NestJS con separación de capas. La lógica de agregación y de
firma es pura, no depende de HTTP ni de proveedores, y por eso se prueba con
tests unitarios.

```
src/
├── connectors/    interfaz IConnector + un adaptador por API externa
├── aggregation/   mediana, descarte de atípicos y servicio que orquesta
└── signing/       firma Ed25519, verificación y clave pública
```

Cada fuente implementa la interfaz `IConnector`, así que agregar una nueva,
gratuita o de pago, es crear un archivo.

Decisiones documentadas en `docs/adr/`:

- [ADR 001](docs/adr/001-monolito-modular.md): monolito modular
- [ADR 002](docs/adr/002-firma-ed25519-y-claves.md): firma Ed25519 y gestión de claves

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

Cubren la agregación (mediana, descarte de atípicos, fuentes insuficientes), el
servicio de agregación con conectores simulados (una fuente caída no rompe el
resultado) y la firma (un valor o una hora alterados invalidan la firma).

## Seguridad

- Las claves y contraseñas viven en `.env`, que no se sube al repositorio.
- Las respuestas de las APIs externas se validan antes de usarse.
- Las entradas del usuario se validan (por ejemplo `lat` y `lon`).
- La clave privada de firma está en una variable de entorno. Es adecuado para un
  MVP y no para producción: ver los límites en el ADR 002.

## Estado del proyecto

Proyecto estudiantil en desarrollo.

**Funciona:** cuatro conectores, agregación por mediana, resultado firmado,
verificación de firmas y tests unitarios.

**Pendiente:**

- Circuit breaker, caché y reintentos para las fuentes externas.
- Entrega por webhook con protección contra SSRF.
- Programación periódica de consultas.
- Autenticación y límite de peticiones.
- Panel web mínimo y despliegue en la nube.

La base de datos (PostgreSQL con Prisma) está configurada y con un primer modelo,
pero los endpoints actuales todavía no la usan.

## Licencia

MIT
