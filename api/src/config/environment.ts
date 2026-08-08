import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  WEB_ORIGIN: z.string().default('http://localhost:4200,http://localhost:8080'),
  DATABASE_URL: z
    .string()
    .default(
      'postgresql://knowlibrary:knowlibrary@localhost:5432/knowlibrary?schema=public',
    ),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  SESSION_SECRET: z
    .string()
    .min(32)
    .default('development-session-secret-change-this-value'),
  CSRF_SECRET: z
    .string()
    .min(32)
    .default('development-csrf-secret-change-this-value'),
  ENCRYPTION_KEY: z
    .string()
    .default('bG9jYWwtZGV2ZWxvcG1lbnQta2V5LWNoYW5nZS1tZQ=='),
  LOG_LEVEL: z.string().default('info'),
});

export type Environment = z.infer<typeof schema>;

export function validateEnvironment(
  input: Record<string, unknown>,
): Environment {
  return schema.parse(input);
}
