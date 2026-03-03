<template>
  <div class="room-page">
    <div v-if="loading" class="loading">Loading room...</div>
    <div v-else-if="room" class="room-container">
      <div class="room-header">
        <h2>{{ room.title }}</h2>
        <span class="badge">{{ room.settings?.rulesMode === 1 ? '⚡ Advanced' : '📋 Simple' }}</span>
        <span v-if="room.isPrivate" class="badge">🔒 Private</span>
      </div>

      <div class="players-section">
        <h3>Players ({{ room.players?.length || 0 }}/2)</h3>
        <div class="players-list">
          <div v-for="player in (room.players || [])" :key="player" class="player-item">
            <span class="player-dot green"></span>
            {{ player }}
            <span v-if="player === room.ownerUsername" class="owner-badge">👑 Owner</span>
            <span v-if="player === currentUser?.username" class="you-badge">You</span>
          </div>
          <div v-if="(room.players || []).length < 2" class="player-waiting">
            <span class="player-dot gray"></span>
            Waiting for player...
          </div>
        </div>
      </div>

      <div v-if="redirecting" class="redirect-notice">
        <div class="spinner"></div>
        Game is starting...
      </div>

      <div v-else class="room-actions">
        <!-- Owner sees Start button (active only when 2 players) -->
        <template v-if="isOwner">
          <button
            class="btn-start"
            :disabled="!canStartGame"
            @click="startGame"
          >
            {{ canStartGame ? '▶ Start Game' : '⏳ Waiting for 2nd player...' }}
          </button>
        </template>
        <!-- Non-owner sees waiting message when room is full -->
        <template v-else>
          <div v-if="room.players?.length === 2" class="waiting-owner">
            ⏳ Waiting for owner to start the game...
          </div>
        </template>
        <button class="btn-leave" @click="leaveRoom">← Leave Room</button>
      </div>
    </div>
    <div v-else class="error-state">Room not found</div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex';
import { io } from 'socket.io-client';
import api from '../api/axios';

export default {
  data() {
    return {
      room: null,
      loading: true,
      pollTimer: null,
      redirecting: false,
      socket: null,
    };
  },
  computed: {
    ...mapGetters(['currentUser']),
    isOwner() {
      return this.room && this.room.ownerUsername === this.currentUser?.username;
    },
    canStartGame() {
      return this.isOwner && this.room?.players?.length === 2;
    },
  },
  async mounted() {
    await this.loadRoom();
    this.pollTimer = setInterval(this.loadRoom, 2000);
    this.connectRoomSocket();
  },
  beforeUnmount() {
    clearInterval(this.pollTimer);
    if (this.socket) this.socket.disconnect();
  },
  methods: {
    async loadRoom() {
      try {
        const res = await api.get(`/rooms/${this.$route.params.id}`);
        this.room = res.data.room;
        this.loading = false;
      } catch {
        this.loading = false;
      }
    },

    // Connect to game socket just to listen for "game_start_signal" from owner
    connectRoomSocket() {
      const token = localStorage.getItem('uno_token');
      if (!token) return;
      this.socket = io(window.location.origin, {
        path: '/api/game/socket.io',
        auth: { token },
        transports: ['polling', 'websocket'],
      });

      // Join the room channel so we receive broadcast events
      this.socket.on('connect', () => {
        this.socket.emit('watch_room', { roomId: this.$route.params.id });
      });

      // Non-owner listens for owner starting the game
      this.socket.on('room_game_started', ({ roomId }) => {
        if (roomId === this.$route.params.id && !this.isOwner) {
          this.triggerRedirect();
        }
      });
    },

    triggerRedirect() {
      this.redirecting = true;
      clearInterval(this.pollTimer);
      setTimeout(() => {
        this.$router.push(`/game/${this.room._id}`);
      }, 800);
    },

    async startGame() {
      // Owner: signal all players then redirect
      if (this.socket) {
        this.socket.emit('owner_start_game', { roomId: this.$route.params.id });
      }
      clearInterval(this.pollTimer);
      this.$router.push(`/game/${this.room._id}`);
    },

    async leaveRoom() {
      clearInterval(this.pollTimer);
      if (this.socket) this.socket.disconnect();
      await this.$store.dispatch('leaveRoom');
      this.$router.push('/lobby');
    },
  },
};
</script>

<style scoped>
.room-page { max-width: 700px; margin: 40px auto; padding: 24px; }
.room-container { background: #16213e; border-radius: 16px; padding: 32px; border: 1px solid #0f3460; }
.room-header { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; flex-wrap: wrap; }
h2 { color: #e94560; font-size: 1.6rem; }
.badge { background: #0f3460; padding: 4px 10px; border-radius: 20px; font-size: .85rem; color: #aaa; }
h3 { color: #ccc; margin-bottom: 16px; }
.players-list { display: flex; flex-direction: column; gap: 10px; margin-bottom: 24px; }
.player-item { display: flex; align-items: center; gap: 10px; padding: 12px 16px; background: #0f3460; border-radius: 10px; }
.player-waiting { display: flex; align-items: center; gap: 10px; padding: 12px 16px; background: #0a2040; border-radius: 10px; color: #666; border: 1px dashed #1a4a8a; }
.player-dot { width: 10px; height: 10px; border-radius: 50%; }
.player-dot.green { background: #44ff88; }
.player-dot.gray { background: #555; }
.owner-badge { margin-left: auto; font-size: .8rem; color: #ffd700; }
.you-badge { font-size: .8rem; color: #44ff88; margin-left: 4px; }
.room-actions { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.btn-start {
  flex: 1; padding: 14px; background: #44ff88; border: none;
  color: #0a2040; font-weight: bold; border-radius: 10px;
  cursor: pointer; font-size: 1rem; transition: background .2s;
}
.btn-start:hover:not(:disabled) { background: #22dd66; }
.btn-start:disabled { background: #1a3a28; color: #446644; cursor: not-allowed; }
.btn-leave { padding: 14px 24px; background: transparent; border: 1px solid #e94560; color: #e94560; border-radius: 10px; cursor: pointer; white-space: nowrap; }
.btn-leave:hover { background: #e9456022; }
.waiting-owner { flex: 1; padding: 12px 16px; background: #1a2a40; border: 1px solid #2a4a70; border-radius: 10px; color: #88aacc; font-size: .95rem; }
.redirect-notice {
  display: flex; align-items: center; gap: 14px; padding: 16px;
  background: #0a2a1a; border: 1px solid #44ff88; border-radius: 10px;
  color: #44ff88; font-weight: bold; margin-bottom: 12px;
}
.spinner {
  width: 20px; height: 20px; border: 3px solid #1a4a30;
  border-top-color: #44ff88; border-radius: 50%; animation: spin .7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.loading { text-align: center; padding: 60px; color: #aaa; }
.error-state { text-align: center; padding: 60px; color: #ff4d4d; }
</style>
