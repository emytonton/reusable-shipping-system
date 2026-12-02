import { z } from 'zod';
import type { QuoteRequest } from './quote.types';

// Mensagens de validação padrão em português.
z.config(z.locales.pt());

/**
 * Validação da entrada de `POST /v1/quotes`.
 * O mesmo schema gera a documentação da requisição no OpenAPI,
 * então a validação e a documentação nunca ficam diferentes.
 */
const zipCodeSchema = z.string().regex(/^\d{8}$/, 'O CEP deve ter 8 dígitos, sem traço');
const positiveNumber = z.number().positive('Deve ser maior que zero');

export const packageItemSchema = z.object({
  weightKg: positiveNumber,
  heightCm: positiveNumber,
  widthCm: positiveNumber,
  lengthCm: positiveNumber,
  quantity: z.number().int('Deve ser um número inteiro').positive('Deve ser maior que zero'),
});

export const quoteRequestSchema = z.object({
  originZipCode: zipCodeSchema,
  destinationZipCode: zipCodeSchema,
  packages: z.array(packageItemSchema).min(1, 'Informe pelo menos um pacote'),
  sortBy: z.enum(['price', 'deadline']),
}) satisfies z.ZodType<QuoteRequest>;
