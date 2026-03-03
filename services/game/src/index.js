require('dotenv').config();
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const Redis = require('ioredis');
const mongoose = require('mongoose');
const gameRoutes = require('./routes/game');
const { setupSocketHandlers } = require('./socket/handlers');

const app = express();
app.use(express.json());

app.use('/game', gameRoutes);

const pubClient = new Redis(process.env.REDIS_URL || 'redis://redis:6379');
const subClient = pubClient.duplicate();

app.get('/health', async (req, res) => {
  const dbState = mongoose.connection.readyState;
  try {
    await pubClient.ping();
    if (dbState === 1) {
      res.json({ status: 'ok', db: 'connected', redis: 'connected' });
    } else {
      res.status(503).json({ status: 'error', db: 'disconnected', redis: 'connected' });
    }
  } catch {
    res.status(503).json({ status: 'error', db: dbState === 1 ? 'connected' : 'disconnected', redis: 'disconnected' });
  }
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  transports: ['websocket', 'polling'],
});

const PORT = process.env.GAME_PORT || 3005;

Promise.all([
  mongoose.connect(process.env.MONGO_URI, { dbName: 'uno_game' }),
  pubClient.ping(),
]).then(() => {
  console.log('[game] MongoDB and Redis connected');
  io.adapter(createAdapter(pubClient, subClient));
  setupSocketHandlers(io, pubClient);
  server.listen(PORT, () => console.log('[game] listening on ' + PORT));
}).catch(err => {
  console.error('[game] startup error:', err);
  process.exit(1);
});
