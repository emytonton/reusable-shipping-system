# Serviço Reutilizável de Cálculo de Frete

Trabalho 2 de **QXD0068 Reuso de Software** (UFC, Campus Quixadá), Prof. Francisco Victor da Silva Pinheiro.
Abordagem: **Opção A: serviço reutilizável**.

Vários sistemas precisam calcular frete. Em vez de cada um se integrar às transportadoras, todos chamam **este serviço** pela mesma API. Ele consulta as transportadoras em paralelo, converte as respostas para um formato único e devolve as opções ordenadas por preço ou prazo. Se uma transportadora falhar, o serviço continua respondendo com as outras (Timeout, Retry e Circuit Breaker).

As transportadoras são simuladas: os nomes (`carrier-a`, `carrier-b` e `carrier-c`), os preços e os prazos são fictícios.

📄 **Relatório técnico:** [`docs/Relatorio_Trabalho2_Reuso.pdf`](docs/Relatorio_Trabalho2_Reuso.pdf)

```
Loja ─────────┐                          ┌─► Adapter A ─► carrier-a  { price, days }
              ├─► API de Frete (Node.js) ─┼─► Adapter B ─► carrier-b  { valor_centavos, prazo_dias }
Marketplace ──┘     POST /v1/quotes       └─► Adapter C ─► carrier-c  { shipping: { cost, deadlineHours } }

Cada transportadora passa por: Circuit Breaker → Retry → chamada HTTP com timeout
```

## Sumário

- [Requisitos](#requisitos)
- [Executar com Docker (recomendado)](#executar-com-docker-recomendado)
- [Executar sem Docker](#executar-sem-docker)
- [API](#api)
- [Sistemas que reutilizam o serviço](#sistemas-que-reutilizam-o-serviço)
- [Resiliência e simulação de falha](#resiliência-e-simulação-de-falha)
- [Testes](#testes)
- [Configuração](#configuração)
- [Como adicionar uma transportadora](#como-adicionar-uma-transportadora)
- [Padrões de reuso aplicados](#padrões-de-reuso-aplicados)
- [Organização do código](#organização-do-código)
- [Relatório](#relatório)

## Requisitos

- [Docker](https://docs.docker.com/get-docker/) com Docker Compose
- [Node.js 24](https://nodejs.org/) (veja `.nvmrc`). Ele é necessário para rodar os clientes e os testes; a API e as transportadoras rodam no Docker.

## Executar com Docker (recomendado)

```bash
git clone https://github.com/emytonton/reusable-shipping-system.git
cd reusable-shipping-system
docker compose up --build -d
```

O Compose sobe quatro containers: a API (porta `3000`) e as três transportadoras simuladas (`4001`, `4002` e `4003`). A API só inicia depois que as transportadoras passam no healthcheck.

| Endereço | O que é |
|---|---|
| http://localhost:3000/docs | Documentação interativa (Swagger) |
| http://localhost:3000/openapi.json | Contrato OpenAPI 3.0 |
| http://localhost:3000/health | Saúde da API |
| http://localhost:3000/v1/carriers | Transportadoras e estado dos circuitos |

Para acompanhar os logs (novas tentativas e mudanças de estado do circuito) e para parar tudo:

```bash
docker compose logs -f api
docker compose down
```

## Executar sem Docker

São necessários quatro terminais: um para cada transportadora e um para a API.

```bash
npm ci
cp .env.example .env            # no PowerShell: Copy-Item .env.example .env

# terminais 1, 2 e 3: transportadoras simuladas
CARRIER=a PORT=4001 npm run simulator
CARRIER=b PORT=4002 npm run simulator
CARRIER=c PORT=4003 npm run simulator

# terminal 4: API com recarga automática (lê o .env)
npm run dev
```

No PowerShell, defina as variáveis antes do comando, por exemplo: `$env:CARRIER='a'; $env:PORT='4001'; npm run simulator`.

## API

| Rota | Função | Respostas |
|---|---|---|
| `POST /v1/quotes` | Calcula o frete em todas as transportadoras | `200`, `400`, `503` |
| `GET /v1/carriers` | Lista as transportadoras e o estado do circuito (`CLOSED`, `OPEN` ou `HALF_OPEN`) | `200` |
| `GET /health` | Informa se a API está no ar | `200` |
| `GET /docs` | Swagger UI | `200` |
| `GET /openapi.json` | Contrato OpenAPI | `200` |

### `POST /v1/quotes`

```bash
curl -X POST http://localhost:3000/v1/quotes \
  -H "content-type: application/json" \
  -d '{
    "originZipCode": "63900000",
    "destinationZipCode": "60000000",
    "packages": [
      { "weightKg": 1.5, "heightCm": 10, "widthCm": 20, "lengthCm": 30, "quantity": 1 }
    ],
    "sortBy": "price"
  }'
```

Regras: os CEPs têm 8 dígitos, sem traço; pesos, medidas e quantidades são maiores que zero; `quantity` é inteiro; `packages` tem pelo menos um item; `sortBy` é `price` (mais barato primeiro) ou `deadline` (mais rápido primeiro).

**Resposta `200`.** Pelo menos uma transportadora respondeu. Os valores ficam em centavos (`priceCents`):

```json
{
  "quotes": [
    { "carrier": "carrier-a", "service": "standard", "priceCents": 2490, "deliveryDays": 5 },
    { "carrier": "carrier-b", "service": "express",  "priceCents": 3990, "deliveryDays": 2 }
  ],
  "unavailableCarriers": [
    { "carrier": "carrier-c", "reason": "TIMEOUT" }
  ]
}
```

Motivos em `unavailableCarriers`:

| Motivo | Significado |
|---|---|
| `TIMEOUT` | A transportadora não respondeu a tempo |
| `CARRIER_ERROR` | Erro de rede, resposta `4xx`/`5xx` ou resposta fora do formato esperado |
| `CIRCUIT_OPEN` | O circuito está aberto: a API nem tentou chamar a transportadora |

**Erros.** Todos seguem o formato `{ "error": { "code", "message", "details" } }`:

| Status | `code` | Quando |
|---|---|---|
| `400` | `INVALID_REQUEST` / `INVALID_JSON` | Dados inválidos (com a lista de campos em `details`) ou JSON malformado |
| `503` | `NO_CARRIER_AVAILABLE` | Nenhuma transportadora respondeu (com o motivo de cada uma em `details`) |

## Sistemas que reutilizam o serviço

Os dois clientes ficam em `clients/` e **não importam nenhum código de `src/`**. Eles conhecem apenas a URL e o contrato da API, e isso demonstra o reuso. Com a API no ar:

```bash
npm ci                       # uma vez
npm run client:store         # Loja: escolhe o frete MAIS BARATO (sortBy=price)
npm run client:marketplace   # Marketplace: escolhe a entrega MAIS RÁPIDA por vendedor (sortBy=deadline)
```

Saída esperada:

```
[Loja] Calculando o frete mais barato de 63900000 para 60000000...
[Loja] Frete escolhido: carrier-a (standard) - R$ 25,30, 5 dia(s)
[Loja] Outras opções:
        carrier-c (standard) - R$ 32,00, 3 dia(s)
        carrier-b (express) - R$ 40,70, 2 dia(s)

MARKETPLACE: entrega mais rápida por vendedor (API em http://localhost:3000)
Casa do Livro: carrier-b (express), 2 dia(s), R$ 39,90
Tech Sertão: carrier-b (express), 2 dia(s), R$ 75,90
```

O padrão da URL da API é `http://localhost:3000`. Para mudar, use `API_URL` na loja e `FREIGHT_API_URL` no marketplace. A loja também aceita o CEP do cliente como argumento: `npm run client:store -- 01001000`.

**Integrar um novo sistema** não depende de linguagem. Basta enviar `POST /v1/quotes` com JSON e tratar `200`, `400` e `503`. O contrato em `/openapi.json` também pode gerar um cliente automaticamente (por exemplo, com o OpenAPI Generator).

## Resiliência e simulação de falha

| Padrão | Como funciona | Valor padrão |
|---|---|---|
| Timeout | Cada tentativa HTTP é cancelada se passar do limite | 1 s por tentativa; 3 s no total |
| Retry | Repete só em timeout, erro de rede ou `5xx` (nunca em `4xx`) | 2 tentativas, 200 ms entre elas |
| Circuit Breaker | Um circuito por transportadora (Opossum), por fora do Retry. Erros `4xx` não contam como falha | Abre com mais de 50% de falhas e pelo menos 3 chamadas em 30 s; fica aberto por 10 s |
| Resposta parcial | `Promise.allSettled`: a falha de uma transportadora não cancela as outras | sempre ativa |

Roteiro para ver o circuito abrir e fechar:

```bash
# 1. Cotação normal: as três transportadoras respondem
curl -s -X POST http://localhost:3000/v1/quotes -H "content-type: application/json" \
  -d '{"originZipCode":"63900000","destinationZipCode":"60000000","packages":[{"weightKg":1.5,"heightCm":10,"widthCm":20,"lengthCm":30,"quantity":1}],"sortBy":"price"}'

# 2. Derrube uma transportadora
docker compose stop carrier-c

# 3. Repita a cotação. A e B continuam; C aparece em unavailableCarriers com TIMEOUT.
#    Depois de algumas falhas (cerca de 5 ou 6, porque os sucessos dos últimos 30 s também contam), o circuito abre:
curl -s http://localhost:3000/v1/carriers        # carrier-c: "OPEN"
#    Nas próximas cotações o motivo passa a ser CIRCUIT_OPEN, e a resposta é imediata.

# 4. Religue a transportadora e aguarde 10 s. A próxima cotação é o teste do HALF_OPEN.
docker compose start carrier-c
curl -s http://localhost:3000/v1/carriers        # carrier-c: "CLOSED"

# 5. Acompanhe as transições nos logs
docker compose logs api
# [carrier-c] tentativa 2: Transportadora não respondeu em 1000 ms
# [carrier-c] circuito OPEN
# [carrier-c] circuito HALF_OPEN
# [carrier-c] circuito CLOSED
```

Com as três transportadoras paradas, a API responde `503 NO_CARRIER_AVAILABLE`.

## Testes

```bash
npm test            # 52 testes (Jest + Supertest), sem precisar dos containers
npm run typecheck   # conferência de tipos
```

Os testes usam adapters e respostas HTTP simulados. Eles cobrem a conversão dos três Adapters, a ordenação, a validação (`400`), a resposta parcial (`200`), a falha total (`503`), o Retry (repete em `5xx`, não em `4xx`) e o ciclo completo do Circuit Breaker (abre, fica meio-aberto, fecha e reabre).

## Configuração

Tudo vem de variáveis de ambiente (veja [`.env.example`](.env.example)). No Docker, elas ficam em `docker-compose.yml`.

| Variável | Padrão | Significado |
|---|---|---|
| `PORT` | `3000` | Porta da API |
| `CARRIER_A_URL`, `CARRIER_B_URL`, `CARRIER_C_URL` | sem padrão | URL de cada transportadora. Sem URL, a transportadora não é usada |
| `CARRIER_TIMEOUT_MS` | `1000` | Timeout de cada tentativa |
| `RETRY_MAX_ATTEMPTS` | `2` | Total de tentativas (`1` desliga o Retry) |
| `RETRY_DELAY_MS` | `200` | Espera entre tentativas |
| `CIRCUIT_TIMEOUT_MS` | `3000` | Timeout total no Circuit Breaker |
| `CIRCUIT_ERROR_THRESHOLD_PERCENT` | `50` | Taxa de falhas que abre o circuito |
| `CIRCUIT_VOLUME_THRESHOLD` | `3` | Mínimo de chamadas na janela antes de poder abrir |
| `CIRCUIT_ROLLING_WINDOW_MS` | `30000` | Janela de contagem das falhas |
| `CIRCUIT_RESET_TIMEOUT_MS` | `10000` | Tempo aberto antes da chamada de teste |

O simulador usa `CARRIER` (`a`, `b` ou `c`) e `PORT`.

## Como adicionar uma transportadora

1. Crie o Adapter em `src/carriers/adapters/`, implementando `CarrierAdapter` e convertendo o formato dela para `Quote`.
2. Registre a fábrica em `src/carriers/carrier-adapter-factories.ts`.
3. Configure a URL dela no ambiente e no `src/config.ts`.

A rota, o `QuoteService`, a ordenação, a resiliência e os clientes **não mudam**. A nova transportadora ganha automaticamente o seu próprio Circuit Breaker.

## Padrões de reuso aplicados

| Padrão / conceito | Onde aparece | Benefício |
|---|---|---|
| Serviço com contrato estável | API `/v1` + OpenAPI | Sistemas em qualquer linguagem usam a API sem conhecer o código |
| Adapter | `src/carriers/adapters/` | Converte três formatos diferentes para um só |
| Strategy | `src/quotes/sorting/` | Ordena por preço ou prazo sem reescrever a cotação |
| Registro + injeção de dependência | `CarrierRegistry`, fábricas e `src/container.ts` | Novas transportadoras sem mudar a cotação; testes com dependências falsas |
| Configuração externa | `src/config.ts` + variáveis de ambiente | A mesma imagem roda em qualquer ambiente |

## Organização do código

```
src/
├── quotes/          # contrato, schema (Zod), rota POST /v1/quotes, QuoteService e ordenação (Strategy)
├── carriers/        # interface CarrierAdapter, Adapters A/B/C, registro, cliente HTTP e rota /v1/carriers
├── resilience/      # Retry, política de erros e Circuit Breaker (Opossum)
├── openapi/         # documento OpenAPI e rotas /docs e /openapi.json
├── health/          # rota /health
├── config.ts        # leitura e validação das variáveis de ambiente
├── container.ts     # raiz de composição (injeção de dependência)
├── app.ts           # criação da aplicação Express
└── server.ts        # ponto de entrada
test/                # testes (Jest + Supertest)
simulator/           # transportadoras simuladas (um código, três formatos)
clients/
├── store/           # Sistema 1: loja
└── marketplace/     # Sistema 2: marketplace
docs/
├── Relatorio_Trabalho2_Reuso.pdf   # relatório técnico
├── relatorio/relatorio.html        # fonte do relatório
└── img/                            # evidências usadas no relatório
```

### Scripts

| Script | Uso |
|---|---|
| `npm run dev` | API com recarga automática |
| `npm run build` / `npm start` | Compila para `dist/` e executa a versão compilada |
| `npm run simulator` | Uma transportadora simulada (`CARRIER` e `PORT`) |
| `npm run client:store` / `npm run client:marketplace` | Clientes que reutilizam o serviço |
| `npm test` / `npm run typecheck` | Testes e conferência de tipos |

## Relatório

O relatório técnico está em [`docs/Relatorio_Trabalho2_Reuso.pdf`](docs/Relatorio_Trabalho2_Reuso.pdf). Ele traz introdução, descrição da solução, arquitetura e tecnologias, padrões de reuso, demonstração da reutilização com evidências e conclusão.

O PDF é gerado a partir de [`docs/relatorio/relatorio.html`](docs/relatorio/relatorio.html). Para gerar de novo após editar, use o Chrome:

```bash
chrome --headless --no-pdf-header-footer --print-to-pdf=docs/Relatorio_Trabalho2_Reuso.pdf docs/relatorio/relatorio.html
```

## Autores

- Emilly Paiva Belo ([@emytonton](https://github.com/emytonton))
- Victor Veras
