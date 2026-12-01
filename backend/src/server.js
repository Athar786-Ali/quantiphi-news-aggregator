import mongoose from 'mongoose';
import { config } from './config.js';
import { connectDatabase } from './models/index.js';
import { createApp } from './app.js';
try {
  await connectDatabase(config.mongoUri);
  console.log('MongoDB connected.');
} catch {
  console.error(
    'MongoDB unavailable. Start local MongoDB or configure MONGODB_URI. API will report 503.',
  );
}
const server = createApp().listen(config.port, '127.0.0.1', () => {
  console.log(`NewsPulse API: http://127.0.0.1:${config.port}`);
  console.log(`Frontend (development): ${config.origin}`);
  console.log(
    `News mode: ${config.demo ? 'DEMO — original synthetic stories' : 'LIVE — configured news providers'}`,
  );
});
async function shutdown() {
  server.close();
  await mongoose.disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
