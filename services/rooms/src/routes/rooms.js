const router = require('express').Router();
const bcrypt = require('bcryptjs');
const Room = require('../models/Room');
const { authMiddleware } = require('../middleware/auth');

// GET / - list rooms
router.get('/', authMiddleware, async (req, res) => {
  try {
    const rooms = await Room.find({}).lean();
    const result = rooms.map(r => ({
      id: r._id,
      title: r.title,
      ownerUsername: r.ownerUsername,
      isPrivate: r.isPrivate,
      playerCount: r.players.length,
      settings: r.settings,
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST / - create room
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { title, isPrivate, password, settings } = req.body;
    if (!title || title.length < 3 || title.length > 50) {
      return res.status(400).json({ error: 'title must be 3-50 chars' });
    }
    if (isPrivate && !password) {
      return res.status(400).json({ error: 'Private room requires a password' });
    }
    let passwordHash = null;
    if (isPrivate && password) {
      passwordHash = await bcrypt.hash(password, 10);
    }
    const rulesMode = settings && [0, 1].includes(settings.rulesMode) ? settings.rulesMode : 0;
    const room = await Room.create({
      ownerUsername: req.user.username,
      title,
      isPrivate: !!isPrivate,
      passwordHash,
      players: [req.user.username],
      settings: { rulesMode },
    });
    res.status(201).json({ room });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /:id
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const room = await Room.findById(req.params.id).lean();
    if (!room) return res.status(404).json({ error: 'Room not found' });
    res.json({ room });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /:id - edit room (owner only)
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    if (room.ownerUsername !== req.user.username && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: not the owner' });
    }
    const { title, isPrivate, password, settings } = req.body;
    if (title !== undefined) {
      if (title.length < 3 || title.length > 50) {
        return res.status(400).json({ error: 'title must be 3-50 chars' });
      }
      room.title = title;
    }
    if (isPrivate !== undefined) room.isPrivate = !!isPrivate;
    if (password !== undefined) {
      room.passwordHash = password ? await bcrypt.hash(password, 10) : null;
    }
    if (settings && [0, 1].includes(settings.rulesMode)) {
      room.settings.rulesMode = settings.rulesMode;
    }
    await room.save();
    res.json({ room });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /:id - owner or admin
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    if (room.ownerUsername !== req.user.username && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: not the owner' });
    }
    await Room.findByIdAndDelete(req.params.id);
    res.json({ message: 'Room deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /:id/join
router.post('/:id/join', authMiddleware, async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    if (room.players.includes(req.user.username)) {
      return res.json({ room });
    }
    if (room.players.length >= 2) {
      return res.status(400).json({ error: 'Room is full' });
    }
    if (room.isPrivate) {
      const { password } = req.body;
      if (!password) return res.status(403).json({ error: 'Password required' });
      const valid = await bcrypt.compare(password, room.passwordHash);
      if (!valid) return res.status(403).json({ error: 'Wrong password' });
    }
    room.players.push(req.user.username);
    await room.save();
    res.json({ room });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /:id/leave
router.post('/:id/leave', authMiddleware, async (req, res) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    room.players = room.players.filter(p => p !== req.user.username);
    // if owner leaves, transfer ownership or delete
    if (room.ownerUsername === req.user.username) {
      if (room.players.length > 0) {
        room.ownerUsername = room.players[0];
      } else {
        await Room.findByIdAndDelete(req.params.id);
        return res.json({ message: 'Left and room deleted (no players)' });
      }
    }
    await room.save();
    res.json({ message: 'Left room' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
