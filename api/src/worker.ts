import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

async function bootstrapWorker() {
  process.env.WORKER_MODE = 'true';
  const application = await NestFactory.createApplicationContext(AppModule, {
    bufferLogs: true,
  });
  application.useLogger(application.get(Logger));
  application.enableShutdownHooks();
  application.get(Logger).log('Worker BullMQ iniciado', 'Worker');
}

void bootstrapWorker();
