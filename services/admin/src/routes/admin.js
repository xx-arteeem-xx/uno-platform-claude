const router = require('express').Router();
const { authMiddleware, roleMiddleware } = require('../middleware/auth');
const svc = require('../clients/serviceClient');

const adminOnly = [authMiddleware, roleMiddleware('admin')];

// GET /admin/stats
router.get('/stats', ...adminOnly, async (req, res) => {
  try {
    const [userStats, roomData, sessions] = await Promise.all([
      svc.getUserStats(),
      svc.getRoomCount(),
      svc.getActiveSessions(),
    ]);
    res.json({
      totalUsers: userStats.totalUsers,
      bannedUsers: userStats.bannedUsers,
      totalRooms: roomData.count,
      activeGames: Array.isArray(sessions) ? sessions.filter(s => s.status === 'active').length : 0,
    });
  } catch (err) {
    console.error('[admin/stats]', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /admin/users
router.get('/users', ...adminOnly, async (req, res) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const data = await svc.getUsers({ page, limit, search });
    res.json(data);
  } catch (err) {
    console.error('[admin/users]', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /admin/users/:id/ban
router.post('/users/:id/ban', ...adminOnly, async (req, res) => {
  try {
    const data = await svc.banUser(req.params.id);
    res.json(data);
  } catch (err) {
    if (err.response?.status === 404) return res.status(404).json({ error: 'User not found' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /admin/users/:id/unban
router.post('/users/:id/unban', ...adminOnly, async (req, res) => {
  try {
    const data = await svc.unbanUser(req.params.id);
    res.json(data);
  } catch (err) {
    if (err.response?.status === 404) return res.status(404).json({ error: 'User not found' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /admin/users/:id/reset-password
router.post('/users/:id/reset-password', ...adminOnly, async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'newPassword must be at least 6 chars' });
    }
    const data = await svc.resetUserPassword(req.params.id, newPassword);
    res.json(data);
  } catch (err) {
    if (err.response?.status === 404) return res.status(404).json({ error: 'User not found' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /admin/rooms
router.get('/rooms', ...adminOnly, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const data = await svc.getRooms({ page, limit });
    res.json(data);
  } catch (err) {
    console.error('[admin/rooms]', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /admin/rooms/:id
router.delete('/rooms/:id', ...adminOnly, async (req, res) => {
  try {
    const data = await svc.deleteRoom(req.params.id);
    res.json(data);
  } catch (err) {
    if (err.response?.status === 404) return res.status(404).json({ error: 'Room not found' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /admin/rooms/:id/reset-password
router.post('/rooms/:id/reset-password', ...adminOnly, async (req, res) => {
  try {
    const data = await svc.updateRoom(req.params.id, { password: null });
    res.json({ message: 'Room password reset', room: data.room });
  } catch (err) {
    if (err.response?.status === 404) return res.status(404).json({ error: 'Room not found' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /admin/rooms/:id/title
router.put('/rooms/:id/title', ...adminOnly, async (req, res) => {
  try {
    const { title } = req.body;
    if (!title || title.length < 3 || title.length > 50) {
      return res.status(400).json({ error: 'title must be 3-50 chars' });
    }
    const data = await svc.updateRoom(req.params.id, { title });
    res.json({ message: 'Room title updated', room: data.room });
  } catch (err) {
    if (err.response?.status === 404) return res.status(404).json({ error: 'Room not found' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
