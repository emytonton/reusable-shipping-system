# Serviço Reutilizável de Cálculo de Frete

Trabalho 2 de QXD0068 - Reuso de Software (Opção A: serviço reutilizável).

Vários sistemas precisam calcular frete. Em vez de cada um se integrar às transportadoras, todos chamam este serviço pela mesma API. Ele consulta as transportadoras, converte as respostas para um formato único e devolve as opções ordenadas. As transportadoras, os preços e os prazos são **simulados**.

> README provisório. A versão completa (execução, rotas, clientes, testes e simulação de falha) entra no fim do desenvolvimento.

## Requisitos

- Node.js 24 (ver `.nvmrc`)
- Docker e Docker Compose

## Executar localmente

```bash
npm ci
cp .env.example .env
npm run dev
```

## Scripts

| Script | Uso |
|---|---|
| `npm run dev` | sobe a API com recarga automática |
| `npm run build` | compila para `dist/` |
| `npm start` | executa a versão compilada |
| `npm run typecheck` | confere os tipos |
| `npm test` | roda os testes |

## Organização

```
src/
├── quotes/       # contrato, rota, schemas, cotação e ordenação
├── carriers/     # interface, registro, adapters, cliente HTTP e rota de status
├── resilience/   # Retry e Circuit Breaker
├── health/       # rota de saúde
├── config.ts     # leitura das variáveis de ambiente
├── app.ts        # criação da aplicação Express
└── server.ts     # ponto de entrada
test/             # testes
simulator/        # transportadoras simuladas
clients/          # sistemas que reutilizam o serviço (loja e marketplace)
docs/             # relatório, diagramas e prints
```
