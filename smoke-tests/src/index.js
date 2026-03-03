const axios = require('axios');
const { io } = require('socket.io-client');

const BASE_URL = process.env.BASE_URL || 'http://nginx';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'codex-uno-admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'qweasdzxc';

let passed = 0;
let failed = 0;

async function assert(name, fn) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     ${err.message}`);
    failed++;
  }
}

function assertEqual(actual, expected, msg) {
  if (actual !== expected) throw new Error(`${msg}: expected ${expected}, got ${actual}`);
}

function assertOk(val, msg) {
  if (!val) throw new Error(msg || 'Assertion failed');
}

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function runTests() {
  console.log('\n🧪 UNO Platform Smoke Tests\n');
  let adminToken = null;
  let createdRoomId = null;

  // 1. Health checks
  console.log('📡 Health Checks:');

  await assert('nginx /health responds', async () => {
    const res = await axios.get(`${BASE_URL}/health`, { timeout: 10000 });
    assertEqual(res.status, 200, 'nginx health status');
  });

  await assert('auth service /health responds', async () => {
    const res = await axios.get(`${BASE_URL}/api/auth/health`);
    assertOk(res.data.status === 'ok', 'auth health ok');
    assertOk(res.data.db === 'connected', 'auth db connected');
  });

  await assert('rooms service /health responds', async () => {
    const res = await axios.get(`${BASE_URL}/api/rooms/health`);
    assertOk(res.data.status === 'ok', 'rooms health ok');
  });

  await assert('mdm service /health responds', async () => {
    const res = await axios.get(`${BASE_URL}/api/mdm/health`);
    assertOk(res.data.status === 'ok', 'mdm health ok');
  });

  await assert('admin service /health responds', async () => {
    const res = await axios.get(`${BASE_URL}/api/admin/health`);
    assertOk(res.data.status === 'ok', 'admin health ok');
  });

  await assert('game service /health responds (both instances behind LB)', async () => {
    const r1 = await axios.get(`${BASE_URL}/api/game/health`);
    assertOk(r1.data.status === 'ok', 'game health ok');
    assertOk(r1.data.redis === 'connected', 'game redis connected');
  });

  // 2. Auth
  console.log('\n🔐 Auth Tests:');

  await assert('admin login succeeds', async () => {
    const res = await axios.post(`${BASE_URL}/api/auth/login`, {
      username: ADMIN_USERNAME,
      password: ADMIN_PASSWORD,
    });
    assertOk(res.data.token, 'token returned');
    assertOk(res.data.user.role === 'admin', 'role is admin');
    adminToken = res.data.token;
  });

  await assert('GET /auth/me returns admin user', async () => {
    const res = await axios.get(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertOk(res.data.username === ADMIN_USERNAME, 'correct username');
    assertOk(res.data.role === 'admin', 'correct role');
  });

  await assert('register new user', async () => {
    const testUser = `smoke_test_${Date.now()}`;
    const res = await axios.post(`${BASE_URL}/api/auth/register`, {
      username: testUser,
      password: 'smoke123',
    });
    assertOk(res.data.token, 'token on register');
    assertOk(res.data.user.role === 'user', 'default role user');
  });

  await assert('login with wrong password fails', async () => {
    try {
      await axios.post(`${BASE_URL}/api/auth/login`, {
        username: ADMIN_USERNAME,
        password: 'wrongpassword',
      });
      throw new Error('Should have failed');
    } catch (err) {
      assertOk(err.response?.status === 401, `Expected 401, got ${err.response?.status}`);
    }
  });

  // 3. Rooms
  console.log('\n🏠 Rooms Tests:');

  await assert('create room as admin', async () => {
    const res = await axios.post(`${BASE_URL}/api/rooms/`, {
      title: 'Smoke Test Room',
      isPrivate: false,
      settings: { rulesMode: 0 },
    }, { headers: { Authorization: `Bearer ${adminToken}` } });
    assertOk(res.data.room, 'room returned');
    assertOk(res.data.room.title === 'Smoke Test Room', 'correct title');
    createdRoomId = res.data.room._id;
  });

  await assert('list rooms returns created room', async () => {
    const res = await axios.get(`${BASE_URL}/api/rooms/`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertOk(Array.isArray(res.data), 'rooms is array');
    const found = res.data.find(r => r.id === createdRoomId);
    assertOk(found, 'created room found in list');
  });

  await assert('get room by id', async () => {
    const res = await axios.get(`${BASE_URL}/api/rooms/${createdRoomId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertOk(res.data.room, 'room returned');
    assertEqual(res.data.room._id, createdRoomId, 'correct id');
  });

  await assert('delete room as owner', async () => {
    const res = await axios.delete(`${BASE_URL}/api/rooms/${createdRoomId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertOk(res.data.message, 'delete message returned');
  });

  await assert('deleted room returns 404', async () => {
    try {
      await axios.get(`${BASE_URL}/api/rooms/${createdRoomId}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      throw new Error('Should have 404d');
    } catch (err) {
      assertOk(err.response?.status === 404, `Expected 404, got ${err.response?.status}`);
    }
  });

  // 4. Admin panel
  console.log('\n⚙️  Admin Tests:');

  await assert('admin stats endpoint works', async () => {
    const res = await axios.get(`${BASE_URL}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertOk(typeof res.data.totalUsers === 'number', 'totalUsers is number');
    assertOk(typeof res.data.totalRooms === 'number', 'totalRooms is number');
  });

  await assert('admin users list works', async () => {
    const res = await axios.get(`${BASE_URL}/api/admin/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertOk(Array.isArray(res.data.users), 'users is array');
    assertOk(typeof res.data.total === 'number', 'total is number');
  });

  // 5. Game service
  console.log('\n🎮 Game Service Tests:');

  await assert('game sessions endpoint responds', async () => {
    const res = await axios.get(`${BASE_URL}/api/game/sessions`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertOk(Array.isArray(res.data), 'sessions is array');
  });

  await assert('game service socket.io connect works', async () => {
    await new Promise((resolve, reject) => {
      const socket = io(BASE_URL, {
        auth: { token: adminToken },
        path: '/api/game/socket.io',
        transports: ['polling'],
        timeout: 8000,
      });
      const timeout = setTimeout(() => {
        socket.disconnect();
        reject(new Error('Socket connection timeout'));
      }, 8000);
      socket.on('connect', () => {
        clearTimeout(timeout);
        socket.disconnect();
        resolve();
      });
      socket.on('connect_error', (err) => {
        clearTimeout(timeout);
        reject(new Error(`Socket connect_error: ${err.message}`));
      });
    });
  });

  // 6. MDM
  console.log('\n📦 MDM Tests:');

  await assert('mdm entries list works (admin)', async () => {
    const res = await axios.get(`${BASE_URL}/api/mdm/entries`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertOk(Array.isArray(res.data), 'entries is array');
    assertOk(res.data.length > 0, 'seeded entries exist');
  });

  // Summary
  console.log(`\n${'─'.repeat(40)}`);
  console.log(`Smoke Tests Complete: ${passed} passed, ${failed} failed`);

  if (failed > 0) {
    console.error('❌ Some smoke tests FAILED');
    process.exit(1);
  } else {
    console.log('✅ All smoke tests PASSED');
    process.exit(0);
  }
}

// Wait a bit for services to stabilize, then run
console.log('⏳ Waiting 5s for services to stabilize...');
setTimeout(runTests, 5000);
