const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { internalMiddleware } = require('../middleware/auth');

// GET /internal/users?ids=id1,id2
router.get('/users', internalMiddleware, async (req, res) => {
  try {
    const { ids, page = 1, limit = 20, search } = req.query;
    let query = {};
    if (ids) {
      const idArray = ids.split(',').filter(Boolean);
      query._id = { $in: idArray };
    }
    if (search) {
      query.username = { $regex: search, $options: 'i' };
    }
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      User.find(query).select('-passwordHash').skip(skip).limit(parseInt(limit)).lean(),
      User.countDocuments(query),
    ]);
    res.json({ users, total });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /internal/stats
router.get('/stats', internalMiddleware, async (req, res) => {
  try {
    const [totalUsers, bannedUsers] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isBanned: true }),
    ]);
    res.json({ totalUsers, bannedUsers });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /internal/reset-password/:id
router.post('/reset-password/:id', internalMiddleware, async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'newPassword must be at least 6 chars' });
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    const user = await User.findByIdAndUpdate(req.params.id, { passwordHash }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /internal/ban/:id
router.post('/ban/:id', internalMiddleware, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { isBanned: true }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ message: `User ${user.username} banned` });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /internal/unban/:id
router.post('/unban/:id', internalMiddleware, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { isBanned: false }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ message: `User ${user.username} unbanned` });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
