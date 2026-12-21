import { createApp } from './app.js';
import { env } from './config/env.js';
import { ensureCoreSections, prisma } from './lib/prisma.js';

async function start() {
  await prisma.$connect();
  await ensureCoreSections();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`Placement Revision Hub API running on http://localhost:${env.port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
