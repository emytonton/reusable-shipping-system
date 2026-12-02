/**
 * Sistema 2 que reutiliza o serviço: um marketplace com vários vendedores.
 * Ele quer a entrega mais rápida para cada vendedor (`sortBy: deadline`), enquanto a loja quer o frete mais barato.
 * Como a loja, não importa nada de `src/`: só conhece a URL e o contrato público da API.
 */

interface FreightQuote {
  carrier: string;
  service: string;
  priceCents: number;
  deliveryDays: number;
}

interface FreightQuoteResponse {
  quotes: FreightQuote[];
  unavailableCarriers: { carrier: string; reason: string }[];
}

interface Seller {
  name: string;
  zipCode: string;
  item: { weightKg: number; heightCm: number; widthCm: number; lengthCm: number; quantity: number };
}

const apiUrl = process.env.FREIGHT_API_URL ?? 'http://localhost:3000';
const buyerZipCode = '60000000';

const sellers: Seller[] = [
  { name: 'Casa do Livro', zipCode: '63900000', item: { weightKg: 1.5, heightCm: 10, widthCm: 20, lengthCm: 30, quantity: 1 } },
  { name: 'Tech Sertão', zipCode: '01001000', item: { weightKg: 3, heightCm: 15, widthCm: 30, lengthCm: 40, quantity: 2 } },
];

const formatPrice = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

async function fastestQuotes(seller: Seller): Promise<FreightQuoteResponse> {
  const response = await fetch(`${apiUrl}/v1/quotes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      originZipCode: seller.zipCode,
      destinationZipCode: buyerZipCode,
      packages: [seller.item],
      sortBy: 'deadline',
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`a API respondeu ${response.status}: ${await response.text()}`);
  return (await response.json()) as FreightQuoteResponse;
}

async function main(): Promise<void> {
  console.log(`MARKETPLACE: entrega mais rápida por vendedor (API em ${apiUrl})\n`);

  for (const seller of sellers) {
    try {
      const { quotes, unavailableCarriers } = await fastestQuotes(seller);
      const fastest = quotes[0]; // A API já devolve as cotações ordenadas por prazo.
      console.log(
        fastest
          ? `${seller.name}: ${fastest.carrier} (${fastest.service}), ${fastest.deliveryDays} dia(s), ${formatPrice(fastest.priceCents)}`
          : `${seller.name}: nenhuma opção de entrega`,
      );
      for (const { carrier, reason } of unavailableCarriers) {
        console.log(`  indisponível: ${carrier} (${reason})`);
      }
    } catch (error) {
      console.error(`${seller.name}: não foi possível cotar (${(error as Error).message})`);
      process.exitCode = 1;
    }
  }
}

void main();
