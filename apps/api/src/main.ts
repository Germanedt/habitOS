import { createApp } from './setup';

async function main() {
  const app = await createApp();
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
void main();
