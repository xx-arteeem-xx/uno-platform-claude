require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const roomRoutes = require('./routes/rooms');
const internalRoutes = require('./routes/internal');
const { startCleanupJob } = require('./jobs/cleanup');

const app = express();
app.use(express.json());

app.use('/rooms', roomRoutes);
app.use('/internal', internalRoutes);

app.get('/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  if (dbState === 1) {
    res.json({ status: 'ok', db: 'connected' });
  } else {
    res.status(503).json({ status: 'error', db: 'disconnected' });
  }
});

const PORT = process.env.ROOMS_PORT || 3002;

mongoose.connect(process.env.MONGO_URI, { dbName: 'uno_rooms' })
  .then(() => {
    console.log('[rooms] MongoDB connected');
    startCleanupJob();
    app.listen(PORT, () => console.log(`[rooms] listening on ${PORT}`));
  })
  .catch(err => {
    console.error('[rooms] MongoDB connection error:', err);
    process.exit(1);
  });
