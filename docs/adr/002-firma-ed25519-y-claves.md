# ADR 002: Firma Ed25519 y gestión de claves

## Estado
Aceptado

## Contexto
APIBridge entrega un valor agregado de varias fuentes. Para que un tercero pueda
comprobar que el dato salió de APIBridge y que nadie lo alteró en el camino, cada
resultado debe ir firmado. Hay que decidir el algoritmo, dónde vive la clave
privada y cómo se publica la clave pública.

## Decisión
- **Algoritmo:** Ed25519, con el módulo `crypto` de Node. No añade dependencias,
  las firmas son cortas (64 bytes) y no hay parámetros delicados que configurar.
- **Qué se firma:** el payload junto con `signedAt`, serializados en JSON
  canónico (claves ordenadas), para que el mismo dato produzca siempre los mismos
  bytes. Alterar el valor o la hora invalida la firma.
- **Clave privada:** en la variable de entorno `SIGNING_PRIVATE_KEY_B64`, dentro
  de `.env`, que nunca se sube al repositorio. El par se genera una sola vez con
  `scripts/generate-keys.js`. Si se generara en cada arranque, las firmas
  anteriores dejarían de poder verificarse.
- **Clave pública:** se expone en `GET /signing/public-key`, y `POST
  /signing/verify` permite comprobar un resultado sin escribir código.

## Consecuencias
- Cualquiera puede verificar un resultado con la clave pública, sin acceso a la
  privada.
- **Límite 1:** una variable de entorno es adecuada para un MVP y no para
  producción. En producción la clave debe vivir en un gestor de secretos (por
  ejemplo AWS Secrets Manager o HashiCorp Vault), con acceso restringido y
  auditado.
- **Límite 2:** no hay rotación de claves. Si la clave se compromete, hay que
  generar un par nuevo y las firmas anteriores solo se podrán verificar si se
  conserva la clave pública antigua. Un diseño más completo incluiría un
  identificador de clave (`kid`) en cada firma.
- **Límite 3:** `GET /signing/public-key` lo sirve el propio servidor. Si el
  servidor se compromete, un atacante podría publicar otra clave. Para confiar de
  verdad, la clave pública debe publicarse también por un canal independiente
  (por ejemplo el README del repositorio).
- La firma prueba integridad y origen. No prueba que los datos de las fuentes
  sean correctos: eso lo cubre la agregación por mediana.
