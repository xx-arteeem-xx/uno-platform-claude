const jwt = require('jsonwebtoken');
const GameSession = require('../models/GameSession');
const {
  buildFullDeck, buildAdvancedDeck, shuffle, dealHands,
  findStartCard, isValidPlay,
} = require('../engine/deck');

const LOCK_TTL = 5;

async function acquireLock(redis, sessionId) {
  const result = await redis.set(`lock:session:${sessionId}`, '1', 'NX', 'EX', LOCK_TTL);
  return result === 'OK';
}
async function releaseLock(redis, sessionId) {
  await redis.del(`lock:session:${sessionId}`);
}

function sanitizeForPlayer(session, playerIndex) {
  const opponentIndex = playerIndex === 0 ? 1 : 0;
  return {
    sessionId: session._id.toString(),
    hand: session.hands[playerIndex] || [],
    topCard: session.topCard,
    currentColor: session.currentColor,
    currentTurn: session.players[session.currentTurnIndex]?.userId,
    opponentCardCount: (session.hands[opponentIndex] || []).length,
    drawPileCount: session.drawPile.length,
    moveSequence: session.moveSequence,
    // If the current player just drew and can play it
    drewCard: session.drewCard || null,
    canPlayDrawn: session.canPlayDrawn || false,
    waiting: false,
  };
}

function reshuffleIfNeeded(session) {
  if (session.drawPile.length === 0 && session.discardPile.length > 1) {
    const top = session.discardPile[session.discardPile.length - 1];
    const rest = session.discardPile.slice(0, -1).sort(() => Math.random() - 0.5);
    session.drawPile = rest;
    session.discardPile = [top];
  }
}

function emitStateToPlayers(io, session) {
  const sessionObj = typeof session.toObject === 'function' ? session.toObject() : session;
  const p0 = session.players[0];
  const p1 = session.players[1];
  if (p0) io.to(p0.socketId).emit('game_state', sanitizeForPlayer(sessionObj, 0));
  if (p1) io.to(p1.socketId).emit('game_state', sanitizeForPlayer(sessionObj, 1));
}

function setupSocketHandlers(io, redis) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('unauthorized'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.data.userId = payload.id;
      socket.data.username = payload.username;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`[game] connected: ${socket.id} user: ${socket.data.username}`);

    // ─── Owner signals game start from Room page ───────────────────────────
    socket.on('owner_start_game', async ({ roomId }) => {
      try {
        // Broadcast to everyone in the room channel so non-owners redirect
        socket.to(`room:${roomId}`).emit('room_game_started', { roomId });
        socket.join(`room:${roomId}`);
      } catch (err) {
        console.error('[game] owner_start_game error:', err);
      }
    });

    // Non-owner joins room channel to listen for start signal
    socket.on('watch_room', ({ roomId }) => {
      socket.join(`room:${roomId}`);
    });

    // ─── Join game session ─────────────────────────────────────────────────
    socket.on('join_game', async ({ roomId }) => {
      try {
        if (!roomId) return socket.emit('error', { code: 'INVALID_ROOM', message: 'roomId required' });

        let session = await GameSession.findOne({ roomId, status: { $in: ['waiting', 'active'] } });

        if (!session) {
          session = await GameSession.create({
            roomId,
            players: [{ userId: socket.data.userId, username: socket.data.username, socketId: socket.id }],
            status: 'waiting',
            hands: [[], []],
            drawPile: [],
            discardPile: [],
          });
        } else {
          const alreadyIn = session.players.find(p => p.userId === socket.data.userId);
          if (alreadyIn) {
            alreadyIn.socketId = socket.id;
          } else {
            if (session.players.length >= 2) {
              return socket.emit('error', { code: 'SESSION_FULL', message: 'Session is full' });
            }
            session.players.push({ userId: socket.data.userId, username: socket.data.username, socketId: socket.id });
          }
          session.markModified('players');
          await session.save();
        }

        socket.join(`session:${session._id}`);

        // Start game when 2 players
        if (session.players.length === 2 && session.status === 'waiting') {
          const deckBuilder = session.rulesMode === 1 ? buildAdvancedDeck : buildFullDeck;
          const deck = shuffle(deckBuilder());
          const topCard = findStartCard(deck);
          const hands = dealHands(deck, 2, 7);

          session.drawPile = deck;
          session.discardPile = [topCard];
          session.hands = hands;
          session.topCard = topCard;
          session.currentColor = topCard.color;
          session.currentTurnIndex = 0;
          session.status = 'active';
          session.markModified('hands');
          session.markModified('drawPile');
          await session.save();

          io.to(`session:${session._id}`).emit('game_started', {
            sessionId: session._id.toString(),
          });
          emitStateToPlayers(io, session);
          // Also send directly to the connecting socket
          const myIndex = session.players.findIndex(p => p.userId === socket.data.userId);
          socket.emit('game_state', sanitizeForPlayer(session.toObject(), myIndex));

        } else if (session.status === 'active') {
          const myIndex = session.players.findIndex(p => p.userId === socket.data.userId);
          if (myIndex !== -1) {
            socket.emit('game_state', sanitizeForPlayer(session.toObject(), myIndex));
          }
        } else {
          socket.emit('game_state', {
            sessionId: session._id.toString(),
            waiting: true,
            playersCount: session.players.length,
          });
        }
      } catch (err) {
        console.error('[game] join_game error:', err);
        socket.emit('error', { code: 'SERVER_ERROR', message: 'Server error' });
      }
    });

    // ─── Play card ─────────────────────────────────────────────────────────
    socket.on('play_card', async ({ sessionId, cardIndex, chosenColor }) => {
      try {
        const session = await GameSession.findById(sessionId);
        if (!session || session.status !== 'active') {
          return socket.emit('error', { code: 'INVALID_SESSION', message: 'Session not active' });
        }
        const playerIndex = session.players.findIndex(p => p.userId === socket.data.userId);
        if (playerIndex === -1) return socket.emit('error', { code: 'NOT_IN_SESSION', message: 'Not in session' });
        if (session.currentTurnIndex !== playerIndex) return socket.emit('error', { code: 'NOT_YOUR_TURN', message: 'Not your turn' });

        const locked = await acquireLock(redis, sessionId);
        if (!locked) return socket.emit('error', { code: 'TURN_LOCKED', message: 'Processing previous move' });

        try {
          const hand = session.hands[playerIndex];
          const card = hand[cardIndex];
          if (!card) return socket.emit('error', { code: 'INVALID_CARD', message: 'Card not found' });
          if (!isValidPlay(card, session.topCard, session.currentColor)) {
            return socket.emit('error', { code: 'INVALID_PLAY', message: 'Card not playable' });
          }

          // If player had just drawn and is playing a different card (not the drawn one), that's fine
          // Clear drew state
          session.drewCard = null;
          session.canPlayDrawn = false;

          const opponentIdx = playerIndex === 0 ? 1 : 0;

          session.hands[playerIndex].splice(cardIndex, 1);
          session.discardPile.push(card);
          session.topCard = card;

          if (card.color === 'wild') {
            const valid = ['red', 'green', 'blue', 'yellow'];
            session.currentColor = valid.includes(chosenColor) ? chosenColor : 'red';
          } else {
            session.currentColor = card.color;
          }

          // Apply card effects — +2 and +4 force opponent to draw AND skip
          // skip and reverse in 1v1 also skip opponent
          if (card.value === 'draw2') {
            for (let i = 0; i < 2; i++) {
              reshuffleIfNeeded(session);
              if (session.drawPile.length > 0) session.hands[opponentIdx].push(session.drawPile.pop());
            }
            session.currentTurnIndex = playerIndex; // opponent skipped
          } else if (card.value === 'wild_draw4') {
            for (let i = 0; i < 4; i++) {
              reshuffleIfNeeded(session);
              if (session.drawPile.length > 0) session.hands[opponentIdx].push(session.drawPile.pop());
            }
            session.currentTurnIndex = playerIndex; // opponent skipped
          } else if (card.value === 'skip' || card.value === 'reverse') {
            session.currentTurnIndex = playerIndex; // stay (skip opponent in 1v1)
          } else {
            session.currentTurnIndex = opponentIdx; // normal turn pass
          }

          session.moveSequence += 1;
          session.markModified('hands');
          session.markModified('drawPile');
          session.markModified('discardPile');

          // Check win
          if (session.hands[playerIndex].length === 0) {
            session.status = 'finished';
            session.winner = socket.data.userId;
            await session.save();
            io.to(`session:${sessionId}`).emit('game_over', {
              winner: socket.data.username,
              loser: session.players[opponentIdx].username,
              reason: 'no_cards',
            });
            return;
          }

          await session.save();

          io.to(`session:${sessionId}`).emit('card_played', {
            playedBy: socket.data.username,
            card,
            nextTurn: session.players[session.currentTurnIndex]?.userId,
            topCard: session.topCard,
            currentColor: session.currentColor,
          });

          emitStateToPlayers(io, session);

        } finally {
          await releaseLock(redis, sessionId);
        }
      } catch (err) {
        console.error('[game] play_card error:', err);
        socket.emit('error', { code: 'SERVER_ERROR', message: 'Server error' });
      }
    });

    // ─── Draw card ─────────────────────────────────────────────────────────
    socket.on('draw_card', async ({ sessionId }) => {
      try {
        const session = await GameSession.findById(sessionId);
        if (!session || session.status !== 'active') {
          return socket.emit('error', { code: 'INVALID_SESSION', message: 'Session not active' });
        }
        const playerIndex = session.players.findIndex(p => p.userId === socket.data.userId);
        if (playerIndex === -1) return socket.emit('error', { code: 'NOT_IN_SESSION', message: 'Not in session' });
        if (session.currentTurnIndex !== playerIndex) return socket.emit('error', { code: 'NOT_YOUR_TURN', message: 'Not your turn' });

        const locked = await acquireLock(redis, sessionId);
        if (!locked) return socket.emit('error', { code: 'TURN_LOCKED', message: 'Processing previous move' });

        try {
          reshuffleIfNeeded(session);
          if (session.drawPile.length === 0) {
            return socket.emit('error', { code: 'EMPTY_DECK', message: 'No cards to draw' });
          }

          const drawnCard = session.drawPile.pop();
          session.hands[playerIndex].push(drawnCard);

          // Check if the drawn card can be played
          const canPlay = isValidPlay(drawnCard, session.topCard, session.currentColor);

          if (canPlay) {
            // Player may choose to play it or pass — keep it their turn
            // Store the drawn card info so client knows to offer play/pass
            session.drewCard = drawnCard;
            session.canPlayDrawn = true;
            // drawnCard is already in hand at last index
            session.drawnCardIndex = session.hands[playerIndex].length - 1;
            // Do NOT advance turn yet
          } else {
            // Card not playable — automatically pass turn
            session.drewCard = null;
            session.canPlayDrawn = false;
            session.drawnCardIndex = -1;
            session.currentTurnIndex = playerIndex === 0 ? 1 : 0;
          }

          session.moveSequence += 1;
          session.markModified('hands');
          session.markModified('drawPile');
          await session.save();

          io.to(`session:${sessionId}`).emit('card_drawn', {
            playedBy: socket.data.username,
            count: 1,
            canPlayDrawn: canPlay,
            drawnCardIndex: canPlay ? session.hands[playerIndex].length - 1 : -1,
          });

          emitStateToPlayers(io, session);

        } finally {
          await releaseLock(redis, sessionId);
        }
      } catch (err) {
        console.error('[game] draw_card error:', err);
        socket.emit('error', { code: 'SERVER_ERROR', message: 'Server error' });
      }
    });

    // ─── Pass turn (after drawing unplayable card) ──────────────────────────
    socket.on('pass_turn', async ({ sessionId }) => {
      try {
        const session = await GameSession.findById(sessionId);
        if (!session || session.status !== 'active') return;
        const playerIndex = session.players.findIndex(p => p.userId === socket.data.userId);
        if (playerIndex === -1 || session.currentTurnIndex !== playerIndex) return;

        const locked = await acquireLock(redis, sessionId);
        if (!locked) return socket.emit('error', { code: 'TURN_LOCKED', message: 'Processing previous move' });

        try {
          session.currentTurnIndex = playerIndex === 0 ? 1 : 0;
          session.drewCard = null;
          session.canPlayDrawn = false;
          session.drawnCardIndex = -1;
          session.moveSequence += 1;
          await session.save();

          emitStateToPlayers(io, session);
        } finally {
          await releaseLock(redis, sessionId);
        }
      } catch (err) {
        console.error('[game] pass_turn error:', err);
      }
    });

    // ─── Say UNO ───────────────────────────────────────────────────────────
    socket.on('say_uno', async ({ sessionId }) => {
      try {
        const session = await GameSession.findById(sessionId);
        if (!session) return;
        if (!session.players.find(p => p.userId === socket.data.userId)) return;
        io.to(`session:${sessionId}`).emit('uno_declared', { playedBy: socket.data.username });
      } catch (err) {
        console.error('[game] say_uno error:', err);
      }
    });

    // ─── Leave game ────────────────────────────────────────────────────────
    socket.on('leave_game', async ({ sessionId }) => {
      try {
        const session = await GameSession.findById(sessionId);
        if (!session) return;
        if (session.status === 'active') {
          const opponent = session.players.find(p => p.userId !== socket.data.userId);
          session.status = 'finished';
          session.winner = opponent?.userId || null;
          await session.save();
          io.to(`session:${sessionId}`).emit('game_over', {
            winner: opponent?.username || null,
            loser: socket.data.username,
            reason: 'opponent_left',
          });
        }
        socket.leave(`session:${sessionId}`);
      } catch (err) {
        console.error('[game] leave_game error:', err);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[game] disconnected: ${socket.id}`);
    });
  });
}

module.exports = { setupSocketHandlers };
