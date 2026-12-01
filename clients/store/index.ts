/**
 * Cliente "Loja": no fechamento do carrinho, pede o frete MAIS BARATO.
 * Demonstra o reuso do serviço de frete por um sistema que não conhece o código dele.
 *
 * Uso: npm run client:store   (API_URL padrão: http://localhost:3000)
 */
import { FreightApiError, requestQuotes, type PackageItem } from './freight-api';

const API_URL = process.env.API_URL ?? 'http://localhost:3000';
const STORE_ZIP_CODE = '63900000'; // CEP do depósito da loja

interface CartItem {
  name: string;
  package: PackageItem;
}

const cart: CartItem[] = [
  { name: 'Livro', package: { weightKg: 0.6, heightCm: 4, widthCm: 16, lengthCm: 23, quantity: 2 } },
  { name: 'Caneca', package: { weightKg: 0.4, heightCm: 12, widthCm: 12, lengthCm: 12, quantity: 1 } },
];

const formatBrl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

async function main(): Promise<void> {
  const customerZipCode = process.argv[2] ?? '60000000';
  console.log(`[Loja] Calculando o frete mais barato de ${STORE_ZIP_CODE} para ${customerZipCode}...`);

  const { quotes, unavailableCarriers } = await requestQuotes(API_URL, {
    originZipCode: STORE_ZIP_CODE,
    destinationZipCode: customerZipCode,
    packages: cart.map((item) => item.package),
    sortBy: 'price',
  });

  const [cheapest] = quotes;
  console.log(
    `[Loja] Frete escolhido: ${cheapest.carrier} (${cheapest.service}) - ` +
      `${formatBrl(cheapest.priceCents)}, ${cheapest.deliveryDays} dia(s)`,
  );

  const others = quotes.slice(1);
  if (others.length > 0) console.log('[Loja] Outras opções:');
  for (const quote of others) {
    console.log(`        ${quote.carrier} (${quote.service}) - ${formatBrl(quote.priceCents)}, ${quote.deliveryDays} dia(s)`);
  }
  for (const { carrier, reason } of unavailableCarriers) {
    console.log(`[Loja] Aviso: ${carrier} indisponível (${reason})`);
  }
}

main().catch((error: unknown) => {
  if (error instanceof FreightApiError) {
    console.error(`[Loja] A API de frete recusou o pedido (${error.status} ${error.code}): ${error.message}`);
  } else {
    console.error('[Loja] Não foi possível falar com a API de frete:', error);
  }
  process.exitCode = 1;
});
