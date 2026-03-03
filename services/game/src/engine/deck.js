const COLORS = ['red', 'green', 'blue', 'yellow'];
const VALUES_NORMAL = ['0','1','2','3','4','5','6','7','8','9','skip','reverse','draw2'];
const WILD_CARDS = ['wild','wild_draw4'];

function buildFullDeck() {
  const deck = [];
  for (const color of COLORS) {
    for (const value of VALUES_NORMAL) {
      deck.push({ color, value });
      if (value !== '0') deck.push({ color, value }); // duplicate except 0
    }
  }
  for (const value of WILD_CARDS) {
    for (let i = 0; i < 4; i++) deck.push({ color: 'wild', value });
  }
  return deck;
}

function buildAdvancedDeck() {
  // Smaller deck: only 0-5, skip, draw2 per color + 50% wild ratio
  const deck = [];
  const simpleValues = ['0','1','2','3','4','5','skip','draw2'];
  for (const color of COLORS) {
    for (const value of simpleValues) {
      deck.push({ color, value });
    }
  }
  // 50% bonus (wild) cards
  for (let i = 0; i < Math.floor(deck.length * 0.5); i++) {
    const wildValue = i % 2 === 0 ? 'wild' : 'wild_draw4';
    deck.push({ color: 'wild', value: wildValue });
  }
  return deck;
}

function shuffle(deck) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function dealHands(deck, numPlayers, handSize = 7) {
  const hands = Array.from({ length: numPlayers }, () => []);
  for (let i = 0; i < handSize; i++) {
    for (let p = 0; p < numPlayers; p++) {
      hands[p].push(deck.pop());
    }
  }
  return hands;
}

// Find first non-wild card for top of discard
function findStartCard(deck) {
  let idx = deck.findIndex(c => c.color !== 'wild');
  if (idx === -1) idx = 0;
  const card = deck.splice(idx, 1)[0];
  return card;
}

function isValidPlay(card, topCard, currentColor) {
  if (card.color === 'wild') return true;
  if (card.color === currentColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

function applyCardEffect(card, session, playingPlayerIdx) {
  const opponentIdx = playingPlayerIdx === 0 ? 1 : 0;
  const effects = { skipOpponent: false, drawCards: 0, nextTurn: opponentIdx };

  if (card.value === 'skip') {
    effects.skipOpponent = true;
    effects.nextTurn = playingPlayerIdx; // stay on same player
  } else if (card.value === 'reverse') {
    // In 1v1, reverse acts like skip
    effects.skipOpponent = true;
    effects.nextTurn = playingPlayerIdx;
  } else if (card.value === 'draw2') {
    effects.drawCards = 2;
    effects.nextTurn = playingPlayerIdx;
    // force opponent to draw 2
    for (let i = 0; i < 2; i++) {
      if (session.drawPile.length === 0) reshuffleDiscard(session);
      if (session.drawPile.length > 0) session.hands[opponentIdx].push(session.drawPile.pop());
    }
  } else if (card.value === 'wild_draw4') {
    effects.drawCards = 4;
    effects.nextTurn = playingPlayerIdx;
    for (let i = 0; i < 4; i++) {
      if (session.drawPile.length === 0) reshuffleDiscard(session);
      if (session.drawPile.length > 0) session.hands[opponentIdx].push(session.drawPile.pop());
    }
  }
  return effects;
}

function reshuffleDiscard(session) {
  const topCard = session.discardPile[session.discardPile.length - 1];
  const shuffled = shuffle(session.discardPile.slice(0, -1));
  session.drawPile = shuffled;
  session.discardPile = [topCard];
}

module.exports = {
  buildFullDeck,
  buildAdvancedDeck,
  shuffle,
  dealHands,
  findStartCard,
  isValidPlay,
  applyCardEffect,
  reshuffleDiscard,
};
