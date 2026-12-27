import { MongoClient } from 'mongodb';

const CONNECTION_TIMEOUT_MS = 5000;

export async function connectToMongo(uri: string): Promise<MongoClient> {
  const client = createClient(uri);
  try {
    return await client.connect();
  } catch (error) {
    throw new Error('Could not connect to MongoDB', { cause: error });
  }
}

function createClient(uri: string): MongoClient {
  try {
    return new MongoClient(uri, {
      serverSelectionTimeoutMS: CONNECTION_TIMEOUT_MS,
    });
  } catch {
    // The original error is left out: the URI may contain a password.
    throw new Error('MONGODB_URI is not a valid MongoDB connection string');
  }
}
