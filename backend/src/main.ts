import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './common/configure-app.js';
import { resolveCorsOrigins } from './common/cors.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  configureApp(app);

  const corsOrigins = resolveCorsOrigins({
    corsOrigins: configService.get<string>('CORS_ORIGINS'),
    corsOrigin: configService.get<string>('CORS_ORIGIN'),
    frontendUrl: configService.get<string>('FRONTEND_URL'),
  });

  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  });
  app.enableShutdownHooks();

  const host = configService.get<string>('HOST') ?? '127.0.0.1';
  const port = Number(configService.get<string>('PORT') ?? '3000');

  await app.listen(port, host);
  logger.log(
    `Server listening on http://${host}:${port} (CORS origins: ${corsOrigins.join(', ')})`,
  );
}

await bootstrap();
