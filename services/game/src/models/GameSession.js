const mongoose = require('mongoose');

const cardSchema = new mongoose.Schema({ color: String, value: String }, { _id: false });
const playerSchema = new mongoose.Schema({ userId: String, username: String, socketId: String }, { _id: false });

const gameSessionSchema = new mongoose.Schema({
  roomId: { type: String, required: true, index: true },
  players: [playerSchema],
  status: { type: String, enum: ['waiting', 'active', 'finished'], default: 'waiting', index: true },
  rulesMode: { type: Number, enum: [0, 1], default: 0 },
  currentTurnIndex: { type: Number, default: 0 },
  topCard: cardSchema,
  currentColor: { type: String, default: null },
  drawPile: [cardSchema],
  discardPile: [cardSchema],
  hands: [[cardSchema]],
  moveSequence: { type: Number, default: 0 },
  winner: { type: String, default: null },
  // Draw state: when player draws a card that CAN be played, they get to choose
  drewCard: { type: cardSchema, default: null },
  canPlayDrawn: { type: Boolean, default: false },
  drawnCardIndex: { type: Number, default: -1 },
}, { timestamps: true });

gameSessionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model('GameSession', gameSessionSchema);
