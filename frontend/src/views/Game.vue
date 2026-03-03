<template>
  <div class="game-page">

    <!-- Game Over -->
    <div v-if="gameOver" class="overlay">
      <div class="gameover-card">
        <div class="go-icon">{{ isWinner ? '🏆' : '😔' }}</div>
        <h2>{{ isWinner ? 'You Win!' : 'You Lose!' }}</h2>
        <p v-if="gameOver.reason === 'opponent_left'">Opponent left the game.</p>
        <p v-else>{{ isWinner ? 'You ran out of cards!' : `${gameOver.winner} won!` }}</p>
        <button class="btn-primary" @click="$router.push('/lobby')">Back to Lobby</button>
      </div>
    </div>

    <!-- Connecting -->
    <div v-if="!connected && !gameOver" class="center-screen">
      <div class="spinner"></div>
      <p>Connecting to game server...</p>
      <p v-if="connectError" class="err-text">{{ connectError }}</p>
    </div>

    <!-- Waiting for 2nd player -->
    <div v-if="connected && waiting && !gameOver" class="center-screen">
      <div class="spinner"></div>
      <p>Waiting for opponent to join...</p>
    </div>

    <!-- Color picker modal -->
    <div v-if="showColorPicker" class="overlay">
      <div class="color-picker-box">
        <p>Choose a color:</p>
        <div class="color-grid">
          <button v-for="c in ['red','green','blue','yellow']" :key="c"
            :class="['cbtn', `cbtn-${c}`]" @click="playWithColor(c)">
            {{ c }}
          </button>
        </div>
        <button class="btn-cancel" @click="cancelColorPick">Cancel</button>
      </div>
    </div>

    <!-- Game board -->
    <div v-if="connected && !waiting && !gameOver" class="board">

      <!-- Opponent -->
      <div class="area opponent-area">
        <div class="area-hdr">
          <span>🎴 Opponent</span>
          <span class="badge">{{ opponentCardCount }} cards</span>
        </div>
        <div class="hand">
          <div v-for="i in Math.min(opponentCardCount, 14)" :key="i" class="card card-back"></div>
        </div>
      </div>

      <!-- Center -->
      <div class="area center-area">
        <div class="piles">
          <!-- Draw pile -->
          <div class="pile-slot">
            <div
              :class="['card card-back pile-card', { 'drawable': isMyTurn && !canPlayDrawn }]"
              @click="drawCard"
              title="Draw a card"
            ></div>
            <span class="pile-lbl">Draw ({{ drawPileCount }})</span>
          </div>

          <!-- Discard pile -->
          <div class="pile-slot">
            <div v-if="topCard" :class="['card', `card-${topCard.color}`]">
              <span class="cv">{{ fv(topCard.value) }}</span>
            </div>
            <div v-else class="card card-empty"></div>
            <span class="pile-lbl">Discard</span>
          </div>
        </div>

        <!-- Turn banner -->
        <div class="turn-banner" :class="{ 'my-turn': isMyTurn }">
          {{ isMyTurn ? '⭐ Your Turn' : "⏳ Opponent's Turn" }}
        </div>

        <!-- Active color -->
        <div v-if="currentColor" :class="['color-dot-row', `ci-${currentColor}`]">
          ● {{ currentColor }}
        </div>

        <!-- Draw action: player drew a playable card -->
        <div v-if="isMyTurn && canPlayDrawn" class="draw-action-box">
          <p>You drew <strong :class="`txt-${drewCard?.color}`">{{ drewCard ? fv(drewCard.value) : '' }} ({{ drewCard?.color }})</strong> — play it or pass?</p>
          <div class="draw-action-btns">
            <button class="btn-play-drawn" @click="playDrawnCard">▶ Play it</button>
            <button class="btn-pass" @click="passTurn">⏭ Pass turn</button>
          </div>
        </div>
      </div>

      <!-- My hand -->
      <div class="area my-area">
        <div class="area-hdr">
          <span>🃏 Your Hand ({{ hand.length }})</span>
          <button v-if="hand.length === 1" class="btn-uno" @click="sayUno">UNO!</button>
        </div>
        <div class="hand">
          <div
            v-for="(card, idx) in hand"
            :key="idx"
            :class="['card', `card-${card.color}`, cardState(card, idx)]"
            @click="selectCard(idx)"
            :title="cardTitle(card, idx)"
          >
            <span class="cv">{{ fv(card.value) }}</span>
            <!-- Highlight drawn card -->
            <span v-if="canPlayDrawn && idx === drawnCardIndex" class="drew-badge">NEW</span>
          </div>
        </div>
        <div v-if="msg" :class="['game-msg', msgType]">{{ msg }}</div>
      </div>

    </div>
  </div>
</template>

<script>
import { io } from 'socket.io-client';
import { mapState } from 'vuex';

export default {
  data() {
    return {
      socket: null,
      connected: false,
      waiting: false,
      connectError: '',
      roomId: null,
      sessionId: null,
      hand: [],
      topCard: null,
      currentColor: null,
      currentTurn: null,
      opponentCardCount: 0,
      drawPileCount: 0,
      // Draw state
      drewCard: null,
      canPlayDrawn: false,
      drawnCardIndex: -1,
      // UI
      gameOver: null,
      selectedIdx: null,
      showColorPicker: false,
      msg: '',
      msgType: 'info',
    };
  },
  computed: {
    ...mapState(['user']),
    isMyTurn() {
      return !!this.currentTurn && !!this.user && this.currentTurn === this.user.id;
    },
    isWinner() {
      return this.gameOver && this.gameOver.winner === this.user?.username;
    },
  },
  mounted() {
    this.roomId = this.$route.params.sessionId;
    this.connectToGame();
  },
  beforeUnmount() {
    if (this.socket) this.socket.disconnect();
  },
  methods: {
    connectToGame() {
      const token = localStorage.getItem('uno_token');
      if (!token) { this.$router.push('/login'); return; }

      this.socket = io(window.location.origin, {
        path: '/api/game/socket.io',
        auth: { token },
        transports: ['polling', 'websocket'],
        reconnection: true,
        reconnectionAttempts: 5,
        timeout: 10000,
      });

      this.socket.on('connect', () => {
        console.log('[game] connected', this.socket.id);
        this.connected = true;
        this.connectError = '';
        this.waiting = true;
        this.socket.emit('join_game', { roomId: this.roomId });
      });

      this.socket.on('connect_error', (err) => {
        console.error('[game] connect_error:', err.message);
        this.connectError = `Connection error: ${err.message}`;
      });

      this.socket.on('disconnect', () => {
        if (!this.gameOver) this.connected = false;
      });

      this.socket.on('game_started', (data) => {
        console.log('[game] game_started', data);
        this.waiting = false;
        if (data.sessionId) this.sessionId = data.sessionId;
      });

      this.socket.on('game_state', (state) => {
        console.log('[game] game_state', state);
        if (state.waiting) { this.waiting = true; return; }
        this.waiting = false;
        this.applyState(state);
      });

      this.socket.on('card_played', (data) => {
        this.currentColor = data.currentColor;
        this.topCard = data.topCard;
        // If opponent played +2/+4, show message
        if (data.card?.value === 'draw2') this.showMsg(`${data.playedBy} played +2 — you draw 2 and skip!`, 'warn');
        else if (data.card?.value === 'wild_draw4') this.showMsg(`${data.playedBy} played +4 — you draw 4 and skip!`, 'warn');
        else if (data.card?.value === 'skip') this.showMsg(`${data.playedBy} played Skip!`, 'info');
        else if (data.card?.value === 'reverse') this.showMsg(`${data.playedBy} played Reverse (skip in 1v1)!`, 'info');
      });

      this.socket.on('card_drawn', (data) => {
        if (data.playedBy !== this.user?.username) {
          this.showMsg(`Opponent drew a card`, 'info');
        }
      });

      this.socket.on('uno_declared', (data) => {
        this.showMsg(`🔴 ${data.playedBy} said UNO!`, 'uno');
      });

      this.socket.on('game_over', (data) => { this.gameOver = data; });
      this.socket.on('opponent_left', () => {
        this.gameOver = { winner: this.user?.username, loser: '', reason: 'opponent_left' };
      });
      this.socket.on('error', (data) => {
        console.warn('[game] server error:', data);
        this.showMsg(data.message, 'error');
      });
    },

    applyState(state) {
      if (state.sessionId) this.sessionId = state.sessionId;
      if (Array.isArray(state.hand)) this.hand = state.hand;
      if (state.topCard !== undefined) this.topCard = state.topCard;
      if (state.currentColor !== undefined) this.currentColor = state.currentColor;
      if (state.currentTurn !== undefined) this.currentTurn = state.currentTurn;
      if (state.opponentCardCount !== undefined) this.opponentCardCount = state.opponentCardCount;
      if (state.drawPileCount !== undefined) this.drawPileCount = state.drawPileCount;
      // Draw state
      this.drewCard = state.drewCard || null;
      this.canPlayDrawn = !!state.canPlayDrawn;
      this.drawnCardIndex = state.drawnCardIndex ?? -1;
    },

    isPlayable(card) {
      if (!this.topCard) return false;
      if (card.color === 'wild') return true;
      if (card.color === this.currentColor) return true;
      if (card.value === this.topCard.value) return true;
      return false;
    },

    cardState(card, idx) {
      // When player has drawn a card that can be played — only that card + normal playables are active
      if (!this.isMyTurn) return 'dimmed';
      if (this.canPlayDrawn) {
        // Only the drawn card can be played (or pass)
        if (idx === this.drawnCardIndex) return 'playable new-card';
        return 'dimmed';
      }
      if (this.isPlayable(card)) return 'playable';
      return 'unplayable';
    },

    cardTitle(card, idx) {
      if (!this.isMyTurn) return '';
      if (this.canPlayDrawn) {
        if (idx === this.drawnCardIndex) return 'Play this drawn card';
        return 'You must play the drawn card or pass';
      }
      return this.isPlayable(card) ? 'Click to play' : 'Not playable now';
    },

    selectCard(idx) {
      if (!this.isMyTurn) { this.showMsg("It's not your turn!", 'error'); return; }

      // If in "drew a playable card" state — only allow playing the drawn card
      if (this.canPlayDrawn) {
        if (idx !== this.drawnCardIndex) {
          this.showMsg('You must play the drawn card or pass turn', 'error');
          return;
        }
      }

      const card = this.hand[idx];
      if (!this.isPlayable(card)) { this.showMsg("You can't play that card!", 'error'); return; }

      this.selectedIdx = idx;
      if (card.color === 'wild') {
        this.showColorPicker = true;
      } else {
        this.doPlayCard(idx, null);
      }
    },

    doPlayCard(cardIndex, chosenColor) {
      if (!this.sessionId) { this.showMsg('No active session', 'error'); return; }
      this.socket.emit('play_card', { sessionId: this.sessionId, cardIndex, chosenColor });
      this.selectedIdx = null;
      this.showColorPicker = false;
    },

    playWithColor(color) {
      this.doPlayCard(this.selectedIdx, color);
    },

    cancelColorPick() {
      this.showColorPicker = false;
      this.selectedIdx = null;
    },

    // Play the just-drawn card (shortcut button in center)
    playDrawnCard() {
      if (this.drawnCardIndex === -1 || !this.drewCard) return;
      const card = this.drewCard;
      if (card.color === 'wild') {
        this.selectedIdx = this.drawnCardIndex;
        this.showColorPicker = true;
      } else {
        this.doPlayCard(this.drawnCardIndex, null);
      }
    },

    // Pass turn after drawing unplayable card (or choosing not to play drawn card)
    passTurn() {
      if (!this.sessionId) return;
      this.socket.emit('pass_turn', { sessionId: this.sessionId });
      this.canPlayDrawn = false;
      this.drewCard = null;
      this.drawnCardIndex = -1;
    },

    drawCard() {
      if (!this.isMyTurn) { this.showMsg("It's not your turn!", 'error'); return; }
      if (this.canPlayDrawn) { this.showMsg('Play the drawn card or pass first', 'error'); return; }
      if (!this.sessionId) return;
      this.socket.emit('draw_card', { sessionId: this.sessionId });
    },

    sayUno() {
      if (!this.sessionId) return;
      this.socket.emit('say_uno', { sessionId: this.sessionId });
    },

    fv(v) {
      const m = { skip: '⊘', reverse: '↺', draw2: '+2', wild: '★', wild_draw4: '+4' };
      return m[v] !== undefined ? m[v] : v;
    },

    showMsg(text, type = 'info') {
      this.msg = text; this.msgType = type;
      clearTimeout(this._mt);
      this._mt = setTimeout(() => { this.msg = ''; }, 3500);
    },
  },
};
</script>

<style scoped>
.game-page { min-height: calc(100vh - 56px); display: flex; flex-direction: column; padding: 10px; background: #0f1923; }

.board { display: flex; flex-direction: column; gap: 10px; max-width: 860px; margin: 0 auto; width: 100%; }

.area { background: #16213e; border-radius: 14px; padding: 14px 16px; border: 1px solid #1a3a6a; }
.area-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; color: #aaa; font-size: .9rem; }
.badge { background: #0f3460; padding: 2px 10px; border-radius: 20px; font-size: .82rem; }

/* Cards */
.hand { display: flex; flex-wrap: wrap; gap: 6px; min-height: 94px; }
.card {
  width: 58px; height: 88px; border-radius: 9px;
  display: flex; align-items: center; justify-content: center;
  font-weight: bold; border: 2px solid rgba(255,255,255,.12);
  user-select: none; flex-shrink: 0; position: relative;
  transition: transform .13s, box-shadow .13s, border-color .13s, opacity .13s;
}
.cv { font-size: 1rem; text-align: center; line-height: 1.1; }
.card-back { background: linear-gradient(135deg, #1a1a5e, #0a0a3a); border-color: #3a3a8a; }
.card-red { background: linear-gradient(135deg, #d63050, #8a1530); color: #fff; }
.card-green { background: linear-gradient(135deg, #28b058, #156030); color: #fff; }
.card-blue { background: linear-gradient(135deg, #3070d8, #143a90); color: #fff; }
.card-yellow { background: linear-gradient(135deg, #e8b800, #a07800); color: #1a1a00; }
.card-wild { background: linear-gradient(135deg, #9030d0, #501880); color: #fff; }
.card-empty { background: #1a2a3a; border: 2px dashed #2a4a6a; }

.playable { cursor: pointer; border-color: #44ff88; box-shadow: 0 0 10px #44ff8855; }
.playable:hover { transform: translateY(-10px); box-shadow: 0 0 18px #44ff8899; }
.new-card { border-color: #ffcc00 !important; box-shadow: 0 0 14px #ffcc0077 !important; }
.unplayable { opacity: .38; cursor: not-allowed; }
.dimmed { opacity: .3; cursor: not-allowed; }

.drew-badge {
  position: absolute; top: -8px; right: -8px;
  background: #ffcc00; color: #1a1a00; font-size: .6rem;
  font-weight: bold; padding: 2px 5px; border-radius: 6px;
}

/* Center */
.center-area { padding: 14px 16px; }
.piles { display: flex; justify-content: center; gap: 40px; align-items: flex-end; margin-bottom: 12px; }
.pile-slot { display: flex; flex-direction: column; align-items: center; gap: 5px; }
.pile-lbl { font-size: .78rem; color: #667; }
.pile-card { cursor: default; }
.drawable { cursor: pointer; border-color: #5588ff !important; box-shadow: 0 0 10px #5588ff44; }
.drawable:hover { transform: scale(1.06); }

.turn-banner {
  text-align: center; padding: 7px; border-radius: 8px;
  background: #0f2a40; color: #778; font-size: .88rem; margin-bottom: 8px;
}
.turn-banner.my-turn { background: #0a3a1a; border: 1px solid #44ff88; color: #44ff88; font-weight: bold; }

.color-dot-row { text-align: center; font-size: .85rem; text-transform: capitalize; margin-bottom: 6px; }
.ci-red { color: #ff6080; } .ci-green { color: #44ee77; }
.ci-blue { color: #5599ff; } .ci-yellow { color: #ffcc00; }

/* Draw action box */
.draw-action-box {
  background: #0a2a3a; border: 1px solid #44aaff; border-radius: 10px;
  padding: 12px 14px; margin-top: 6px; text-align: center;
}
.draw-action-box p { color: #cce; margin-bottom: 10px; font-size: .9rem; }
.draw-action-btns { display: flex; gap: 10px; justify-content: center; }
.btn-play-drawn {
  padding: 8px 18px; background: #44ff88; border: none; color: #0a2040;
  font-weight: bold; border-radius: 8px; cursor: pointer;
}
.btn-play-drawn:hover { background: #22dd66; }
.btn-pass {
  padding: 8px 18px; background: transparent; border: 1px solid #aaa;
  color: #aaa; border-radius: 8px; cursor: pointer;
}
.btn-pass:hover { background: #aaa2; }

.txt-red { color: #ff6080; } .txt-green { color: #44ee77; }
.txt-blue { color: #5599ff; } .txt-yellow { color: #ffcc00; }
.txt-wild { color: #cc88ff; }

/* Color picker */
.overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,.75);
  display: flex; align-items: center; justify-content: center; z-index: 300;
}
.color-picker-box {
  background: #16213e; border-radius: 16px; padding: 28px;
  border: 1px solid #1a3a6a; text-align: center; min-width: 280px;
}
.color-picker-box p { color: #ccc; margin-bottom: 16px; font-size: 1rem; }
.color-grid { display: flex; gap: 10px; justify-content: center; margin-bottom: 14px; }
.cbtn { padding: 12px 16px; border: none; border-radius: 10px; font-weight: bold; cursor: pointer; min-width: 66px; text-transform: capitalize; }
.cbtn:hover { filter: brightness(1.15); transform: scale(1.04); }
.cbtn-red { background: #d63050; color: #fff; }
.cbtn-green { background: #28b058; color: #fff; }
.cbtn-blue { background: #3070d8; color: #fff; }
.cbtn-yellow { background: #e8b800; color: #1a1a00; }
.btn-cancel { background: transparent; border: 1px solid #555; color: #999; padding: 7px 18px; border-radius: 8px; cursor: pointer; }

/* UNO button */
.btn-uno { background: #ff4400; border: none; color: white; font-weight: bold; padding: 5px 14px; border-radius: 20px; cursor: pointer; animation: pulse 1s infinite; }
@keyframes pulse { 0%,100% { box-shadow: 0 0 0 0 #ff440066; } 50% { box-shadow: 0 0 0 8px transparent; } }

/* Messages */
.game-msg { margin-top: 8px; padding: 8px 12px; border-radius: 8px; font-size: .88rem; }
.game-msg.error { background: #3a0a0a; border: 1px solid #ff4444; color: #ff8888; }
.game-msg.info { background: #0a1a3a; border: 1px solid #3366aa; color: #88aaff; }
.game-msg.warn { background: #3a2a00; border: 1px solid #ffaa00; color: #ffcc55; }
.game-msg.uno { background: #3a1a00; border: 1px solid #ff6600; color: #ffaa44; font-weight: bold; }

/* Game over card */
.gameover-card { background: #16213e; border-radius: 20px; padding: 48px; text-align: center; border: 2px solid #e94560; max-width: 360px; }
.go-icon { font-size: 4rem; margin-bottom: 12px; }
.gameover-card h2 { font-size: 2rem; color: #e94560; margin-bottom: 10px; }
.gameover-card p { color: #aaa; margin-bottom: 22px; }
.btn-primary { padding: 12px 32px; background: #e94560; border: none; border-radius: 10px; color: white; font-size: 1rem; cursor: pointer; }

/* Center screens */
.center-screen { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 60vh; gap: 16px; color: #aaa; }
.err-text { color: #ff6666; font-size: .9rem; max-width: 400px; text-align: center; }
.spinner { width: 46px; height: 46px; border: 4px solid #1a3a6a; border-top-color: #e94560; border-radius: 50%; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
