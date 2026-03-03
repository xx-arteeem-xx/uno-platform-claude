require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const authRoutes = require('./routes/auth');
const internalRoutes = require('./routes/internal');
const { ensureAdmin } = require('./init/ensureAdmin');

const app = express();
app.use(express.json());

app.use('/auth', authRoutes);
app.use('/internal', internalRoutes);

app.get('/health', async (req, res) => {
  const dbState = mongoose.connection.readyState;
  if (dbState === 1) {
    res.json({ status: 'ok', db: 'connected' });
  } else {
    res.status(503).json({ status: 'error', db: 'disconnected' });
  }
});

const PORT = process.env.AUTH_PORT || 3001;

mongoose.connect(process.env.MONGO_URI, { dbName: 'uno_auth' })
  .then(async () => {
    console.log('[auth] MongoDB connected');
    await ensureAdmin();
    app.listen(PORT, () => console.log(`[auth] listening on ${PORT}`));
  })
  .catch(err => {
    console.error('[auth] MongoDB connection error:', err);
    process.exit(1);
  });
