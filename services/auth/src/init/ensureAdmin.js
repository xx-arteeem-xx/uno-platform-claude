const bcrypt = require('bcryptjs');
const User = require('../models/User');

async function ensureAdmin() {
  const username = process.env.ADMIN_USERNAME || 'codex-uno-admin';
  const password = process.env.ADMIN_PASSWORD || 'qweasdzxc';

  const existing = await User.findOne({ username });
  if (existing) {
    console.log('[auth] Admin user already exists');
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({ username, passwordHash, role: 'admin' });
  console.log(`[auth] Admin user created: ${username}`);
}

module.exports = { ensureAdmin };
