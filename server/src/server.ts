import { app } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';

const startServer = async (): Promise<void> => {
  await connectDatabase();

  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`CreatorPilot API listening on port ${env.PORT}`);
  });
};

startServer().catch((error: unknown) => {
  console.error('Failed to start CreatorPilot API:', error);
  process.exitCode = 1;
});
