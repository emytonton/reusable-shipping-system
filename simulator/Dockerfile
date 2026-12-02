# Transportadoras simuladas. O Node 24 executa TypeScript sem compilar, e o simulador não tem dependências.
FROM node:24-alpine
WORKDIR /app
COPY package.json index.ts ./
USER node
CMD ["node", "index.ts"]
