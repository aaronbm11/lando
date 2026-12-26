import { bootstrap } from './bootstrap';
import { loadConfig } from './config';

const { port } = loadConfig(process.env);

// Express 5 reports listen failures, such as a busy port, to this callback.
bootstrap().listen(port, (error) => {
  if (error) {
    throw error;
  }
  console.log(`Listening on port ${port}`);
});
