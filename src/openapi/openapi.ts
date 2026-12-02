import { z } from 'zod';
import { quoteRequestSchema } from '../quotes/quote.schemas';

/**
 * Documento OpenAPI do serviço: é o contrato que os outros sistemas usam
 * para se integrar, em qualquer linguagem. O schema da requisição é gerado
 * a partir do mesmo schema Zod usado na validação.
 */
const quoteRequestJsonSchema = z.toJSONSchema(quoteRequestSchema, { target: 'openapi-3.0', io: 'input' });

const errorResponse = (description: string, example: unknown) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorResponse' },
      example,
    },
  },
});

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'API de Cálculo de Frete',
    version: '1.0.0',
    description:
      'Serviço reutilizável de cálculo de frete. Consulta várias transportadoras, ' +
      'converte as respostas para um formato único e devolve as opções ordenadas. ' +
      'As transportadoras, os preços e os prazos são simulados.',
  },
  tags: [{ name: 'Cotações' }, { name: 'Status' }],
  paths: {
    '/health': {
      get: {
        tags: ['Status'],
        summary: 'Informa se a API está no ar',
        responses: {
          '200': {
            description: 'API no ar',
            content: { 'application/json': { example: { status: 'ok', uptimeSeconds: 42 } } },
          },
        },
      },
    },
    '/v1/carriers': {
      get: {
        tags: ['Status'],
        summary: 'Lista as transportadoras e o estado do circuito de cada uma',
        description:
          '`CLOSED`: chamadas normais. `OPEN`: a transportadora falhou demais e não é chamada por um tempo. ' +
          '`HALF_OPEN`: uma chamada de teste decide se o circuito volta a fechar.',
        responses: {
          '200': {
            description: 'Transportadoras ativas',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CarriersResponse' },
                example: {
                  carriers: [
                    { id: 'carrier-a', circuitState: 'CLOSED' },
                    { id: 'carrier-b', circuitState: 'CLOSED' },
                    { id: 'carrier-c', circuitState: 'OPEN' },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/v1/quotes': {
      post: {
        tags: ['Cotações'],
        summary: 'Calcula o frete em todas as transportadoras',
        description:
          'Consulta as transportadoras em paralelo. Se alguma falhar, devolve as cotações das outras ' +
          'e informa a que falhou em `unavailableCarriers`. Valores em centavos.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/QuoteRequest' },
              examples: {
                maisBarato: {
                  summary: 'Ordenar pelo menor preço',
                  value: {
                    originZipCode: '63900000',
                    destinationZipCode: '60000000',
                    packages: [{ weightKg: 1.5, heightCm: 10, widthCm: 20, lengthCm: 30, quantity: 1 }],
                    sortBy: 'price',
                  },
                },
                maisRapido: {
                  summary: 'Ordenar pelo menor prazo',
                  value: {
                    originZipCode: '63900000',
                    destinationZipCode: '01310100',
                    packages: [
                      { weightKg: 0.8, heightCm: 5, widthCm: 15, lengthCm: 20, quantity: 2 },
                      { weightKg: 3, heightCm: 20, widthCm: 30, lengthCm: 40, quantity: 1 },
                    ],
                    sortBy: 'deadline',
                  },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Pelo menos uma transportadora respondeu',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/QuoteResponse' },
                examples: {
                  todas: {
                    summary: 'Todas as transportadoras responderam',
                    value: {
                      quotes: [
                        { carrier: 'carrier-a', service: 'standard', priceCents: 2490, deliveryDays: 5 },
                        { carrier: 'carrier-c', service: 'standard', priceCents: 3150, deliveryDays: 3 },
                        { carrier: 'carrier-b', service: 'express', priceCents: 3990, deliveryDays: 2 },
                      ],
                      unavailableCarriers: [],
                    },
                  },
                  parcial: {
                    summary: 'Resposta parcial (uma transportadora fora do ar)',
                    value: {
                      quotes: [
                        { carrier: 'carrier-a', service: 'standard', priceCents: 2490, deliveryDays: 5 },
                        { carrier: 'carrier-b', service: 'express', priceCents: 3990, deliveryDays: 2 },
                      ],
                      unavailableCarriers: [{ carrier: 'carrier-c', reason: 'CIRCUIT_OPEN' }],
                    },
                  },
                },
              },
            },
          },
          '400': errorResponse('Dados inválidos', {
            error: {
              code: 'INVALID_REQUEST',
              message: 'Dados da requisição inválidos',
              details: [{ path: 'originZipCode', message: 'O CEP deve ter 8 dígitos, sem traço' }],
            },
          }),
          '503': errorResponse('Nenhuma transportadora respondeu', {
            error: {
              code: 'NO_CARRIER_AVAILABLE',
              message: 'Nenhuma transportadora respondeu à cotação',
              details: {
                unavailableCarriers: [
                  { carrier: 'carrier-a', reason: 'TIMEOUT' },
                  { carrier: 'carrier-b', reason: 'CARRIER_ERROR' },
                  { carrier: 'carrier-c', reason: 'CIRCUIT_OPEN' },
                ],
              },
            },
          }),
        },
      },
    },
  },
  components: {
    schemas: {
      QuoteRequest: quoteRequestJsonSchema,
      Quote: {
        type: 'object',
        required: ['carrier', 'service', 'priceCents', 'deliveryDays'],
        properties: {
          carrier: { type: 'string', example: 'carrier-a' },
          service: { type: 'string', example: 'standard' },
          priceCents: { type: 'integer', description: 'Preço em centavos', example: 2490 },
          deliveryDays: { type: 'integer', description: 'Prazo em dias', example: 5 },
        },
      },
      UnavailableCarrier: {
        type: 'object',
        required: ['carrier', 'reason'],
        properties: {
          carrier: { type: 'string', example: 'carrier-c' },
          reason: { type: 'string', enum: ['TIMEOUT', 'CARRIER_ERROR', 'CIRCUIT_OPEN'] },
        },
      },
      QuoteResponse: {
        type: 'object',
        required: ['quotes', 'unavailableCarriers'],
        properties: {
          quotes: { type: 'array', items: { $ref: '#/components/schemas/Quote' } },
          unavailableCarriers: { type: 'array', items: { $ref: '#/components/schemas/UnavailableCarrier' } },
        },
      },
      CarriersResponse: {
        type: 'object',
        required: ['carriers'],
        properties: {
          carriers: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'circuitState'],
              properties: {
                id: { type: 'string', example: 'carrier-a' },
                circuitState: { type: 'string', enum: ['CLOSED', 'OPEN', 'HALF_OPEN'] },
              },
            },
          },
        },
      },
      ErrorResponse: {
        type: 'object',
        required: ['error'],
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: {},
            },
          },
        },
      },
    },
  },
};
