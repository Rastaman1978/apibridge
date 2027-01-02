import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { RateLimitGuard } from './security/rate-limit.guard';

// Carga apps/api/.env si existe. En producción las variables vienen del entorno.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalGuards(new RateLimitGuard());
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();

