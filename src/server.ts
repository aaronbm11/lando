import { MongoAuditRepository } from './audit/infrastructure/mongo-audit-repository';
import { bootstrap } from './bootstrap';
import { loadConfig } from './config';
import { connectToMongo } from './shared/infrastructure/mongo/connect';

async function main(): Promise<void> {
  const { port, mongodbUri } = loadConfig(process.env);
  const client = await connectToMongo(mongodbUri);
  const app = bootstrap(new MongoAuditRepository(client.db()));

  // Express 5 reports listen failures, such as a busy port, to this callback.
  const server = app.listen(port, (error) => {
    if (error) {
      throw error;
    }
    console.log(`Listening on port ${port}`);
  });

  // The process ends by itself once the requests and the client are closed.
  process.once('SIGTERM', () => {
    server.close(() => void client.close());
  });
}

// A failure here is an unhandled rejection, so Node exits with an error code.
void main();
