const router = require('express').Router();
const jwt = require('jsonwebtoken');
const GameSession = require('../models/GameSession');

function authMiddleware(req, res, next) {
  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  try {
    req.user = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// GET /game/sessions
router.get('/sessions', authMiddleware, async (req, res) => {
  try {
    const sessions = await GameSession.find({ status: { $in: ['waiting', 'active'] } })
      .select('-hands -drawPile -discardPile').lean();
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /game/sessions/:id
router.get('/sessions/:id', authMiddleware, async (req, res) => {
  try {
    const session = await GameSession.findById(req.params.id).select('-hands -drawPile -discardPile').lean();
    if (!session) return res.status(404).json({ error: 'Session not found' });
    res.json({ session });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
