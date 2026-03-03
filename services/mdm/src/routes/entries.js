const router = require('express').Router();
const MdmEntry = require('../models/MdmEntry');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

const adminOnly = [authMiddleware, roleMiddleware('admin')];

// GET /entries
router.get('/', ...adminOnly, async (req, res) => {
  try {
    const entries = await MdmEntry.find({}).lean();
    res.json(entries);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /entries
router.post('/', ...adminOnly, async (req, res) => {
  try {
    const { key, value, description } = req.body;
    if (!key || value === undefined) {
      return res.status(400).json({ error: 'key and value are required' });
    }
    const existing = await MdmEntry.findOne({ key });
    if (existing) return res.status(409).json({ error: 'Entry with this key already exists' });
    const entry = await MdmEntry.create({ key, value, description });
    res.status(201).json({ entry });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /entries/:id
router.get('/:id', ...adminOnly, async (req, res) => {
  try {
    const entry = await MdmEntry.findById(req.params.id).lean();
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    res.json({ entry });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /entries/:id
router.put('/:id', ...adminOnly, async (req, res) => {
  try {
    const { key, value, description } = req.body;
    if (key !== undefined && !key.trim()) {
      return res.status(400).json({ error: 'key cannot be empty' });
    }
    const update = {};
    if (key !== undefined) update.key = key;
    if (value !== undefined) update.value = value;
    if (description !== undefined) update.description = description;
    const entry = await MdmEntry.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    res.json({ entry });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Key already exists' });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /entries/:id
router.delete('/:id', ...adminOnly, async (req, res) => {
  try {
    const entry = await MdmEntry.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    res.json({ message: 'Entry deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
