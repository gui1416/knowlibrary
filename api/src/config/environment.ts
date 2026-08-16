import { z } from 'zod';

/**
 * Valores aplicados somente quando NODE_ENV é 'development' ou 'test'. Em
 * qualquer outro ambiente cada uma destas variáveis é obrigatória: subir com um
 * segredo que está versionado neste arquivo é pior do que não subir.
 */
const developmentDefaults = {
  WEB_ORIGIN: 'http://localhost:4200,http://localhost:8080',
  DATABASE_URL:
    'postgresql://knowlibrary:knowlibrary@localhost:5432/knowlibrary?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SESSION_SECRET: 'development-session-secret-change-this-value',
  CSRF_SECRET: 'development-csrf-secret-change-this-value',
  ENCRYPTION_KEY: 'bG9jYWwtZGV2ZWxvcG1lbnQta2V5LWNoYW5nZS1tZQ==',
} as const;

type ManagedKey = keyof typeof developmentDefaults;

const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.string().default('info'),
  WEB_ORIGIN: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  CSRF_SECRET: z.string().min(32),
  ENCRYPTION_KEY: z.string().min(32),
});

export type Environment = z.infer<typeof schema>;

export function isDevelopmentLike(nodeEnv: unknown): boolean {
  return nodeEnv === 'development' || nodeEnv === 'test';
}

export function validateEnvironment(
  input: Record<string, unknown>,
): Environment {
  const nodeEnv =
    typeof input.NODE_ENV === 'string' ? input.NODE_ENV : 'development';
  const candidate: Record<string, unknown> = { ...input };

  if (isDevelopmentLike(nodeEnv)) {
    for (const [key, value] of Object.entries(developmentDefaults)) {
      candidate[key] ??= value;
    }
  } else {
    const missing = (Object.keys(developmentDefaults) as ManagedKey[]).filter(
      (key) => !candidate[key],
    );
    if (missing.length) {
      throw new Error(
        `Variáveis de ambiente obrigatórias ausentes com NODE_ENV=${nodeEnv}: ${missing.join(', ')}. ` +
          'Defina-as no ambiente da implantação; não há valor padrão fora de desenvolvimento.',
      );
    }
  }

  return schema.parse(candidate);
}
