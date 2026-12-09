import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { applySystemCa } from './database';

export async function createApp() {
  applySystemCa(process.env);
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { abortOnError: false });
  // Detrás del proxy de Vercel: sin esto el límite de intentos vería una única IP para todo el mundo.
  if (process.env.VERCEL) app.set('trust proxy', 1);
  app.use(helmet());
  app.enableCors({ origin: (process.env.WEB_ORIGIN ?? 'http://localhost:5173').split(',') });
  app.setGlobalPrefix('api');
  return app;
}
