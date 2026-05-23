/**
 * NestJS bootstrap. Wires global middleware (helmet, CORS), the validation
 * pipeline, the bigint-serializer interceptor, and the global exception filter.
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger as NestLogger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { BigintSerializerInterceptor } from './common/interceptors/bigint-serializer.interceptor';
import { ConfigService } from '@nestjs/config';
import type { Env } from './common/config/env.schema';

// Catch-all guards for stray async errors. Anything that legitimately needs to
// kill the process should bubble through Nest's normal exception filter — we
// deliberately do NOT call process.exit() here.
const BEARER_RE = /Bearer\s+[A-Za-z0-9._-]+/g;
process.on('unhandledRejection', (reason) => {
  const msg =
    reason instanceof Error ? `${reason.message}\n${reason.stack ?? ''}` : String(reason);
  const safe = msg.replace(BEARER_RE, 'Bearer [REDACTED]');
  // eslint-disable-next-line no-console
  console.error('[unhandledRejection]', safe);
});
process.on('uncaughtException', (err) => {
  const safe = (err.stack ?? err.message ?? String(err)).replace(
    BEARER_RE,
    'Bearer [REDACTED]',
  );
  // eslint-disable-next-line no-console
  console.error('[uncaughtException]', safe);
});

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: false,
  });
  const config = app.get(ConfigService<Env, true>);

  app.use(helmet({ contentSecurityPolicy: false }));
  const webBase = config.get('WEB_BASE_URL', { infer: true });
  app.enableCors({
    // Allow the configured WEB_BASE_URL plus any localhost / 127.0.0.1 / LAN-IP
    // origin in dev so we don't have to bump WEB_BASE_URL every time the dev
    // port shifts. Production should pin this to the canonical host.
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // curl, mobile
      if (origin === webBase) return cb(null, true);
      if (/^https?:\/\/(localhost|127\.0\.0\.1|172\.20\.10\.\d+|192\.168\.\d+\.\d+)(:\d+)?$/.test(origin))
        return cb(null, true);
      return cb(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalInterceptors(new BigintSerializerInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  // Healthz route is registered via HealthModule — no extra wiring here.

  const port = config.get('API_PORT', { infer: true });
  await app.listen(port);
  new NestLogger('Bootstrap').log(`Halal Wallet API listening on :${port}`);
}

void bootstrap();
