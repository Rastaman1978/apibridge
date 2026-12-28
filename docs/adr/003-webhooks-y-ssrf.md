# ADR 003: Entrega por webhook y protección contra SSRF

## Estado
Aceptado

## Contexto
APIBridge enviará resultados firmados a una URL que decide otra persona. Si no se
controla ese destino, un atacante puede registrar una URL que apunte a la red
interna (`localhost`, `10.x.x.x`) o al servicio de metadatos de la nube
(`169.254.169.254`) y usar a APIBridge para leer datos que no debería ver. Ese
ataque se llama SSRF (Server-Side Request Forgery).

## Decisión
La entrega pasa siempre por `validateWebhookUrl` y `sendWebhook`:

- **Solo https, puerto 443**, sin usuario ni contraseña en la URL.
- **Bloqueo de nombres internos** (`localhost`, `.local`, `.internal`).
- **Bloqueo de rangos de IP** privados, de loopback, de enlace local, de metadatos,
  de documentación, multicast y reservados, tanto IPv4 como IPv6, incluidas las
  direcciones IPv4 incrustadas en IPv6 (`::ffff:127.0.0.1`).
- **IPs disfrazadas** (`2130706433`, `0x7f.0.0.1`, `127.1`): la clase `URL` de Node
  las normaliza antes de validar.
- **Se rechaza si cualquiera de las direcciones resueltas no es pública**, porque
  quien controla el DNS puede devolver una pública y otra interna.
- **Contra DNS rebinding:** el emisor se conecta a la IP ya validada y no vuelve a
  resolver el nombre. El certificado TLS se sigue verificando contra el nombre.
- **Sin redirecciones:** una respuesta 3xx cuenta como no entregada, porque una URL
  pública podría redirigir a una dirección interna.
- **Límites:** 5 s de tiempo total y 64 KB de respuesta.
- **`Idempotency-Key`** en cada entrega, para que el receptor ignore repeticiones.

## Consecuencias
- Cada regla tiene tests (`url-guard.spec.ts`, `webhook-sender.spec.ts`).
- **Límite 1:** se usa solo la primera dirección resuelta; si falla, no se prueba con
  las demás.
- **Límite 2:** los tests usan un transporte y un DNS simulados. Todavía no se ha
  probado contra un receptor real, y eso es lo que comprobaría el TLS de verdad.
- **Límite 3:** el emisor aún no está conectado a ningún endpoint. No hay registro de
  destinos, reintentos con espera creciente, cola de entregas fallidas ni límite de
  webhooks por cliente.
- **Límite 4:** esta defensa protege a APIBridge. No autentica al receptor ni al
  emisor: quien reciba el webhook debe verificar la firma Ed25519 del sobre.
- **Límite 5:** la lista de rangos bloqueados hay que mantenerla. Si se asignan
  rangos reservados nuevos, habrá que añadirlos.

## Verificación en vivo (25/12/2026)
Se probó el código compilado contra `httpbin.org`, un servicio público de pruebas,
sin transporte simulado:

- Entrega por https a un receptor real: respuesta 200. Confirma que la conexión TLS
  funciona con la IP fijada y que el certificado se valida contra el nombre.
- Dos respuestas 302 reales: se informan como `delivered: false` y no se siguen.
- `https://169.254.169.254`, `https://localhost` y `http://...`: rechazadas antes de
  enviar nada.

Esto cubre parcialmente el límite 2. **Sigue sin probarse:**

- El caso de DNS rebinding real: se prueba que se conecta a la IP validada, pero con
  un DNS simulado, no con un servidor DNS hostil.
- Receptores con certificados inválidos o caducados.
- Receptores que responden muy despacio o que cortan la conexión a mitad.
- Un receptor propio que verifique la firma Ed25519 del sobre.
