import { z } from 'zod';

/**
 * Configuração externa do serviço: tudo que muda entre ambientes
 * (porta, URLs das transportadoras e limites de resiliência) vem de variáveis de ambiente.
 */
const positiveInt = z.coerce.number().int().positive();

const envSchema = z.object({
  PORT: positiveInt.default(3000),

  CARRIER_A_URL: z.url().optional(),
  CARRIER_B_URL: z.url().optional(),
  CARRIER_C_URL: z.url().optional(),

  CARRIER_TIMEOUT_MS: positiveInt.default(1000),
  RETRY_MAX_ATTEMPTS: positiveInt.default(2),
  RETRY_DELAY_MS: z.coerce.number().int().nonnegative().default(200),
  CIRCUIT_TIMEOUT_MS: positiveInt.default(3000),
  CIRCUIT_ERROR_THRESHOLD_PERCENT: positiveInt.max(100).default(50),
  CIRCUIT_VOLUME_THRESHOLD: positiveInt.default(3),
  CIRCUIT_ROLLING_WINDOW_MS: positiveInt.default(30000),
  CIRCUIT_RESET_TIMEOUT_MS: positiveInt.default(10000),
});

export interface CarrierConfig {
  id: string;
  url: string;
}

export interface ResilienceConfig {
  /** Timeout de cada tentativa HTTP. */
  attemptTimeoutMs: number;
  /** Número total de tentativas (1 = sem Retry). */
  retryMaxAttempts: number;
  retryDelayMs: number;
  /** Timeout total no Opossum. */
  circuitTimeoutMs: number;
  errorThresholdPercentage: number;
  volumeThreshold: number;
  rollingCountTimeoutMs: number;
  resetTimeoutMs: number;
}

export interface AppConfig {
  port: number;
  carriers: CarrierConfig[];
  resilience: ResilienceConfig;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.parse(env);

  // Uma transportadora só entra no serviço se a URL dela estiver configurada.
  const carrierUrls: Array<[string, string | undefined]> = [
    ['carrier-a', parsed.CARRIER_A_URL],
    ['carrier-b', parsed.CARRIER_B_URL],
    ['carrier-c', parsed.CARRIER_C_URL],
  ];

  return {
    port: parsed.PORT,
    carriers: carrierUrls
      .filter((entry): entry is [string, string] => entry[1] !== undefined)
      .map(([id, url]) => ({ id, url })),
    resilience: {
      attemptTimeoutMs: parsed.CARRIER_TIMEOUT_MS,
      retryMaxAttempts: parsed.RETRY_MAX_ATTEMPTS,
      retryDelayMs: parsed.RETRY_DELAY_MS,
      circuitTimeoutMs: parsed.CIRCUIT_TIMEOUT_MS,
      errorThresholdPercentage: parsed.CIRCUIT_ERROR_THRESHOLD_PERCENT,
      volumeThreshold: parsed.CIRCUIT_VOLUME_THRESHOLD,
      rollingCountTimeoutMs: parsed.CIRCUIT_ROLLING_WINDOW_MS,
      resetTimeoutMs: parsed.CIRCUIT_RESET_TIMEOUT_MS,
    },
  };
}
