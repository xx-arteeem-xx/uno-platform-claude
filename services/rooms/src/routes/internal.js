const router = require('express').Router();
const bcrypt = require('bcryptjs');
const Room = require('../models/Room');
const { internalMiddleware } = require('../middleware/auth');

// DELETE /internal/:id
router.delete('/:id', internalMiddleware, async (req, res) => {
  try {
    const room = await Room.findByIdAndDelete(req.params.id);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    res.json({ message: 'Room deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /internal/:id
router.put('/:id', internalMiddleware, async (req, res) => {
  try {
    const { title, password } = req.body;
    const update = {};
    if (title) update.title = title;
    if (password === null) {
      update.passwordHash = null;
      update.isPrivate = false;
    } else if (password) {
      update.passwordHash = await bcrypt.hash(password, 10);
    }
    const room = await Room.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!room) return res.status(404).json({ error: 'Room not found' });
    res.json({ room });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /internal/count
router.get('/count', internalMiddleware, async (req, res) => {
  try {
    const count = await Room.countDocuments();
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /internal/list
router.get('/list', internalMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [rooms, total] = await Promise.all([
      Room.find({}).skip(skip).limit(parseInt(limit)).lean(),
      Room.countDocuments(),
    ]);
    res.json({ rooms, total });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
