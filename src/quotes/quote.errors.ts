import { AppError } from '../shared/errors/app-error';
import type { UnavailableCarrier } from './quote.types';

/** Nenhuma transportadora respondeu à cotação (HTTP 503). */
export class NoCarrierAvailableError extends AppError {
  constructor(readonly unavailableCarriers: UnavailableCarrier[]) {
    super(503, 'NO_CARRIER_AVAILABLE', 'Nenhuma transportadora respondeu à cotação', {
      unavailableCarriers,
    });
  }
}
