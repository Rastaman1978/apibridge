# ADR 001: Monolito modular con Clean Architecture

## Estado
Aceptado

## Contexto
APIBridge integra múltiples APIs externas mediante conectores. El equipo es
pequeño y el tiempo limitado, pero se busca extensibilidad y bajo acoplamiento.

## Decisión
Un solo servicio NestJS organizado en módulos independientes. El dominio
(jobs, agregación) no depende de proveedores ni de HTTP.

## Consecuencias
- Despliegue y depuración simples.
- Cada conector es un módulo reemplazable.
- Si un módulo necesita escalar por separado, puede extraerse a un servicio.