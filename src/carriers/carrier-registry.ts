import type { CarrierAdapter } from './carrier-adapter';

/**
 * Registro das transportadoras ativas.
 * A cotação e a rota de status pedem a lista ao registro, então adicionar
 * uma transportadora não muda nenhuma delas.
 */
export class CarrierRegistry {
  private readonly adapters = new Map<string, CarrierAdapter>();

  constructor(adapters: Iterable<CarrierAdapter> = []) {
    for (const adapter of adapters) this.register(adapter);
  }

  register(adapter: CarrierAdapter): void {
    if (this.adapters.has(adapter.id)) {
      throw new Error(`Transportadora já registrada: ${adapter.id}`);
    }
    this.adapters.set(adapter.id, adapter);
  }

  list(): CarrierAdapter[] {
    return [...this.adapters.values()];
  }
}
