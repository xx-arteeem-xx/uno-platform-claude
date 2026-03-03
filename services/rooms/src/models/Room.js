const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  ownerUsername: { type: String, required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 50 },
  isPrivate: { type: Boolean, default: false },
  passwordHash: { type: String, default: null },
  players: { type: [String], default: [] },
  settings: {
    rulesMode: { type: Number, enum: [0, 1], default: 0 },
  },
}, { timestamps: true });

roomSchema.index({ title: 'text' });

module.exports = mongoose.model('Room', roomSchema);
