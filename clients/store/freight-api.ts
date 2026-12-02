/**
 * Cliente HTTP mínimo da API de frete, do ponto de vista da loja.
 * A loja não importa nada de `src/`: só conhece a URL e o contrato público (OpenAPI).
 */

export interface PackageItem {
  weightKg: number;
  heightCm: number;
  widthCm: number;
  lengthCm: number;
  quantity: number;
}

export interface FreightQuote {
  carrier: string;
  service: string;
  priceCents: number;
  deliveryDays: number;
}

export interface FreightQuoteResponse {
  quotes: FreightQuote[];
  unavailableCarriers: { carrier: string; reason: string }[];
}

export class FreightApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'FreightApiError';
  }
}

export async function requestQuotes(
  apiUrl: string,
  body: {
    originZipCode: string;
    destinationZipCode: string;
    packages: PackageItem[];
    sortBy: 'price' | 'deadline';
  },
): Promise<FreightQuoteResponse> {
  const response = await fetch(`${apiUrl}/v1/quotes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const { error } = (await response.json()) as { error?: { code?: string; message?: string } };
    throw new FreightApiError(response.status, error?.code ?? 'UNKNOWN', error?.message ?? 'Erro na API de frete');
  }
  return (await response.json()) as FreightQuoteResponse;
}
