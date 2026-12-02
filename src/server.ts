import { createApp } from './app';
import { loadConfig } from './config';
import { buildDependencies } from './container';

const config = loadConfig();
const app = createApp(buildDependencies(config));

app.listen(config.port, () => {
  console.log(`API de frete ouvindo na porta ${config.port} (Swagger em /docs)`);
});
