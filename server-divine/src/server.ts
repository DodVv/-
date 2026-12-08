import { buildApp } from './app';
import { loadConfig } from './config';
import { createRepo } from './repo';
import { createLlm } from './services/llm';

const config = loadConfig();
const repo = createRepo(config);
const llm = createLlm(config.llm);

await repo.init();
const app = buildApp({ config, repo, llm, logger: true });

const shutdown = async (signal: string) => {
  app.log.info(`收到 ${signal}，正在关闭问卦服务`);
  await app.close();
  await repo.close();
  process.exit(0);
};
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ host: config.host, port: config.port });
app.log.info(
  `server-divine 已启动：http://${config.host}:${config.port}  repo=${repo.kind} llm=${llm.mode}(${llm.model})`,
);
