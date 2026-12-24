import { app } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';

async function main(): Promise<void> {
  await connectDB();
  const server = app.listen(env.PORT, () => logger.info(`Server berjalan di port ${env.PORT}`));

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Mematikan server');
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Gagal memulai server');
  process.exit(1);
});
