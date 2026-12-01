import { createApp } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const app = createApp();

app.listen(config.port, () => {
  console.log(`API de frete ouvindo na porta ${config.port}`);
});
