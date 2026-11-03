import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error('MONGODB_URI is missing. Add your MongoDB Atlas connection string to .env.local.');
}

const globalForMongo = globalThis;
const client = globalForMongo.otgMongoClient ?? new MongoClient(uri, {
  serverSelectionTimeoutMS: 10000,
});

if (process.env.NODE_ENV !== 'production') {
  globalForMongo.otgMongoClient = client;
}

export const mongoDb = client.db(process.env.MONGODB_DB || 'otgwardrobe');
export const mongoClient = client;
