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
  console.error(JSON.stringify({event:'startup_failed',type:error instanceof Error?error.name:'unknown'}));
  process.exit(1);
});
