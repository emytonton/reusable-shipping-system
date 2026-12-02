// Transportadora simulada: os preços e os prazos são fictícios.
// O mesmo código atende A, B e C. A variável CARRIER define preço, prazo e formato da resposta,
// para que cada transportadora tenha um formato diferente (e o serviço precise de um Adapter para cada uma).
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface CarrierProfile {
  baseCents: number;
  centsPerKg: number;
  days: number;
  format: (cents: number, days: number) => unknown;
}

const profiles: Record<string, CarrierProfile> = {
  a: {
    baseCents: 1890,
    centsPerKg: 400,
    days: 5,
    format: (cents, days) => ({ price: cents / 100, days }),
  },
  b: {
    baseCents: 2790,
    centsPerKg: 800,
    days: 2,
    format: (cents, days) => ({ valor_centavos: cents, prazo_dias: days }),
  },
  c: {
    baseCents: 2400,
    centsPerKg: 500,
    days: 3,
    format: (cents, days) => ({ shipping: { cost: (cents / 100).toFixed(2), deadlineHours: days * 24 } }),
  },
};

const carrierId = (process.env.CARRIER ?? 'a').toLowerCase();
const port = Number(process.env.PORT ?? 4001);
const profile = profiles[carrierId];
if (!profile) throw new Error(`CARRIER inválida: "${carrierId}". Use a, b ou c.`);
const { baseCents, centsPerKg, days, format } = profile;

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

/** Soma o peso total dos pacotes ou devolve null se os dados forem inválidos. */
function totalWeightKg(body: any): number | null {
  if (!Array.isArray(body?.packages) || body.packages.length === 0) return null;
  let total = 0;
  for (const item of body.packages) {
    if (!(item?.weightKg > 0) || !(item?.quantity > 0)) return null;
    total += item.weightKg * item.quantity;
  }
  return Number.isFinite(total) ? total : null;
}

async function handleQuote(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let text = '';
  req.setEncoding('utf8');
  for await (const chunk of req) text += chunk;

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return sendJson(res, 400, { error: 'JSON inválido' });
  }

  const weightKg = totalWeightKg(body);
  if (weightKg === null) return sendJson(res, 400, { error: 'Pacotes inválidos' });

  // Regra simples e previsível: valor fixo + valor por kg.
  const cents = Math.round(baseCents + centsPerKg * weightKg);
  console.log(`[carrier-${carrierId}] cotação: ${weightKg} kg, ${cents} centavos`);
  sendJson(res, 200, format(cents, days));
}

const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    return sendJson(res, 200, { status: 'ok', carrier: `carrier-${carrierId}` });
  }
  if (req.method === 'POST' && req.url === '/quote') {
    handleQuote(req, res).catch((error) => {
      console.error(error);
      if (!res.headersSent) sendJson(res, 500, { error: 'Erro interno' });
      else res.end();
    });
    return;
  }
  sendJson(res, 404, { error: 'Rota não encontrada' });
});

server.listen(port, () => console.log(`Transportadora carrier-${carrierId} na porta ${port}`));

// Sem isso, o Docker espera 10 s para parar o container.
process.on('SIGTERM', () => process.exit(0));
