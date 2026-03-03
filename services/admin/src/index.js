require('dotenv').config();
const express = require('express');
const adminRoutes = require('./routes/admin');

const app = express();
app.use(express.json());

app.use('/admin', adminRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = process.env.ADMIN_PORT || 3004;
app.listen(PORT, () => console.log(`[admin] listening on ${PORT}`));
