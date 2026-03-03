require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const entriesRouter = require('./routes/entries');
const { seedMdm } = require('./init/seed');

const app = express();
app.use(express.json());

app.use('/mdm/entries', entriesRouter);

app.get('/health', (req, res) => {
  const dbState = mongoose.connection.readyState;
  if (dbState === 1) {
    res.json({ status: 'ok', db: 'connected' });
  } else {
    res.status(503).json({ status: 'error', db: 'disconnected' });
  }
});

const PORT = process.env.MDM_PORT || 3003;

mongoose.connect(process.env.MONGO_URI, { dbName: 'uno_mdm' })
  .then(async () => {
    console.log('[mdm] MongoDB connected');
    await seedMdm();
    app.listen(PORT, () => console.log(`[mdm] listening on ${PORT}`));
  })
  .catch(err => {
    console.error('[mdm] MongoDB connection error:', err);
    process.exit(1);
  });
