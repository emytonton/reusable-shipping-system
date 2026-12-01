/**
 * Contrato público do serviço de frete.
 * Estes tipos descrevem o que entra e o que sai da API `/v1/quotes`
 * e são compartilhados por todas as partes internas do serviço.
 */

export type SortBy = 'price' | 'deadline';

export interface PackageItem {
  weightKg: number;
  heightCm: number;
  widthCm: number;
  lengthCm: number;
  quantity: number;
}

export interface QuoteRequest {
  originZipCode: string;
  destinationZipCode: string;
  packages: PackageItem[];
  sortBy: SortBy;
}

/** Cotação já convertida para o formato único do serviço. */
export interface Quote {
  carrier: string;
  service: string;
  /** Valor em centavos, para evitar erros de arredondamento. */
  priceCents: number;
  deliveryDays: number;
}

export type UnavailableReason = 'TIMEOUT' | 'CARRIER_ERROR' | 'CIRCUIT_OPEN';

export interface UnavailableCarrier {
  carrier: string;
  reason: UnavailableReason;
}

export interface QuoteResponse {
  quotes: Quote[];
  unavailableCarriers: UnavailableCarrier[];
}
