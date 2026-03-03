<template>
  <div class="lobby">
    <div class="lobby-header">
      <h2>Game Lobby</h2>
      <button class="btn-create" @click="showCreate = true">+ Create Room</button>
    </div>

    <div v-if="showCreate" class="modal-overlay" @click.self="showCreate = false">
      <div class="modal">
        <h3>Create Room</h3>
        <input v-model="form.title" placeholder="Room title" maxlength="50" />
        <label class="checkbox-label">
          <input type="checkbox" v-model="form.isPrivate" /> Private room
        </label>
        <input v-if="form.isPrivate" v-model="form.password" type="password" placeholder="Room password" />
        <div class="rules-select">
          <span>Rules Mode:</span>
          <button :class="{ active: form.rulesMode === 0 }" @click="form.rulesMode = 0">Simple</button>
          <button :class="{ active: form.rulesMode === 1 }" @click="form.rulesMode = 1">Advanced</button>
        </div>
        <div v-if="createError" class="error-msg">{{ createError }}</div>
        <div class="modal-actions">
          <button class="btn-primary" @click="createRoom">Create</button>
          <button class="btn-secondary" @click="showCreate = false">Cancel</button>
        </div>
      </div>
    </div>

    <div v-if="joinModalRoom" class="modal-overlay" @click.self="joinModalRoom = null">
      <div class="modal">
        <h3>Join Private Room</h3>
        <p>{{ joinModalRoom.title }}</p>
        <input v-model="joinPassword" type="password" placeholder="Password" />
        <div v-if="joinError" class="error-msg">{{ joinError }}</div>
        <div class="modal-actions">
          <button class="btn-primary" @click="joinPrivateRoom">Join</button>
          <button class="btn-secondary" @click="joinModalRoom = null">Cancel</button>
        </div>
      </div>
    </div>

    <div class="rooms-grid">
      <div v-if="rooms.length === 0" class="no-rooms">No rooms available. Create one!</div>
      <div v-for="room in rooms" :key="room.id" class="room-card">
        <div class="room-title">{{ room.title }}</div>
        <div class="room-meta">
          <span>👤 {{ room.ownerUsername }}</span>
          <span>🎮 {{ room.playerCount }}/2</span>
          <span>{{ room.settings?.rulesMode === 1 ? '⚡ Advanced' : '📋 Simple' }}</span>
          <span v-if="room.isPrivate">🔒 Private</span>
        </div>
        <button
          class="btn-join"
          :disabled="room.playerCount >= 2"
          @click="joinRoom(room)"
        >
          {{ room.playerCount >= 2 ? 'Full' : 'Join' }}
        </button>
      </div>
    </div>

    <button class="btn-refresh" @click="loadRooms">🔄 Refresh</button>
  </div>
</template>

<script>
import { mapState } from 'vuex';
export default {
  data() {
    return {
      showCreate: false,
      form: { title: '', isPrivate: false, password: '', rulesMode: 0 },
      createError: '',
      joinModalRoom: null,
      joinPassword: '',
      joinError: '',
    };
  },
  computed: mapState(['rooms']),
  mounted() { this.loadRooms(); },
  methods: {
    async loadRooms() { await this.$store.dispatch('fetchRooms'); },
    async createRoom() {
      this.createError = '';
      if (!this.form.title || this.form.title.length < 3) {
        this.createError = 'Title must be at least 3 characters'; return;
      }
      try {
        const room = await this.$store.dispatch('createRoom', {
          title: this.form.title,
          isPrivate: this.form.isPrivate,
          password: this.form.isPrivate ? this.form.password : undefined,
          settings: { rulesMode: this.form.rulesMode },
        });
        this.showCreate = false;
        this.$router.push(`/room/${room._id}`);
      } catch (err) {
        this.createError = err.response?.data?.error || 'Failed to create room';
      }
    },
    joinRoom(room) {
      if (room.isPrivate) {
        this.joinModalRoom = room; this.joinPassword = ''; this.joinError = '';
      } else {
        this.doJoin(room.id, null);
      }
    },
    async joinPrivateRoom() {
      this.joinError = '';
      await this.doJoin(this.joinModalRoom.id, this.joinPassword);
    },
    async doJoin(id, password) {
      try {
        const room = await this.$store.dispatch('joinRoom', { id, password });
        this.joinModalRoom = null;
        this.$router.push(`/room/${room._id}`);
      } catch (err) {
        this.joinError = err.response?.data?.error || 'Failed to join';
      }
    },
  },
};
</script>

<style scoped>
.lobby { max-width: 1100px; margin: 0 auto; padding: 24px; }
.lobby-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
h2 { font-size: 1.8rem; color: #e94560; }
.btn-create { background: #e94560; border: none; color: white; padding: 10px 20px; border-radius: 8px; cursor: pointer; font-size: 1rem; }
.rooms-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
.room-card { background: #16213e; border-radius: 12px; padding: 20px; border: 1px solid #0f3460; }
.room-title { font-size: 1.1rem; font-weight: bold; margin-bottom: 12px; color: #e94560; }
.room-meta { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; font-size: .85rem; color: #aaa; }
.btn-join { width: 100%; padding: 10px; background: #0f3460; border: 1px solid #1a4a8a; color: white; border-radius: 8px; cursor: pointer; }
.btn-join:hover:not(:disabled) { background: #1a4a8a; }
.btn-join:disabled { opacity: .4; cursor: not-allowed; }
.btn-refresh { margin-top: 20px; background: transparent; border: 1px solid #aaa; color: #aaa; padding: 8px 16px; border-radius: 8px; cursor: pointer; }
.no-rooms { color: #888; text-align: center; padding: 40px; grid-column: 1/-1; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; z-index: 100; }
.modal { background: #16213e; border-radius: 16px; padding: 32px; width: 400px; border: 1px solid #0f3460; display: flex; flex-direction: column; gap: 14px; }
.modal h3 { color: #e94560; font-size: 1.3rem; }
.modal input { padding: 10px; background: #0f3460; border: 1px solid #1a4a8a; border-radius: 8px; color: white; }
.checkbox-label { display: flex; align-items: center; gap: 8px; color: #aaa; cursor: pointer; }
.rules-select { display: flex; align-items: center; gap: 8px; }
.rules-select button { padding: 6px 14px; border-radius: 8px; border: 1px solid #0f3460; background: #0f3460; color: #aaa; cursor: pointer; }
.rules-select button.active { background: #e94560; border-color: #e94560; color: white; }
.modal-actions { display: flex; gap: 10px; }
.btn-primary { flex: 1; padding: 10px; background: #e94560; border: none; border-radius: 8px; color: white; cursor: pointer; }
.btn-secondary { flex: 1; padding: 10px; background: transparent; border: 1px solid #aaa; border-radius: 8px; color: #aaa; cursor: pointer; }
.error-msg { color: #ff4d4d; background: #ff4d4d22; border: 1px solid #ff4d4d; padding: 8px; border-radius: 8px; }
</style>
