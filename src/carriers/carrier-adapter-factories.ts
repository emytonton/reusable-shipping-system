import { CarrierAAdapter } from './adapters/carrier-a.adapter';
import { CarrierBAdapter } from './adapters/carrier-b.adapter';
import { CarrierCAdapter } from './adapters/carrier-c.adapter';
import type { CarrierAdapter, HttpCarrierOptions } from './carrier-adapter';

export type CarrierAdapterFactory = (options: HttpCarrierOptions) => CarrierAdapter;

/**
 * Fábricas dos adapters, indexadas pelo id da transportadora.
 * Para adicionar uma transportadora: criar o Adapter, registrar a fábrica aqui
 * e configurar a URL dela no ambiente. A rota e a lógica da cotação não mudam.
 */
export const carrierAdapterFactories: Readonly<Record<string, CarrierAdapterFactory>> = {
  'carrier-a': (options) => new CarrierAAdapter(options),
  'carrier-b': (options) => new CarrierBAdapter(options),
  'carrier-c': (options) => new CarrierCAdapter(options),
};
