<template>
  <div class="admin-page">
    <h2>⚙️ Admin Panel</h2>

    <div class="stats-grid" v-if="stats">
      <div class="stat-card">
        <div class="stat-num">{{ stats.totalUsers }}</div>
        <div class="stat-label">Total Users</div>
      </div>
      <div class="stat-card">
        <div class="stat-num red">{{ stats.bannedUsers }}</div>
        <div class="stat-label">Banned</div>
      </div>
      <div class="stat-card">
        <div class="stat-num">{{ stats.totalRooms }}</div>
        <div class="stat-label">Rooms</div>
      </div>
      <div class="stat-card">
        <div class="stat-num green">{{ stats.activeGames }}</div>
        <div class="stat-label">Active Games</div>
      </div>
    </div>

    <div class="section">
      <h3>Users</h3>
      <div class="search-bar">
        <input v-model="userSearch" placeholder="Search users..." @input="searchUsers" />
      </div>
      <table class="data-table">
        <thead><tr><th>Username</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="u in users" :key="u._id">
            <td>{{ u.username }}</td>
            <td>{{ u.role }}</td>
            <td :class="u.isBanned ? 'red' : 'green'">{{ u.isBanned ? 'Banned' : 'Active' }}</td>
            <td>
              <button v-if="!u.isBanned" class="btn-sm red" @click="banUser(u._id)">Ban</button>
              <button v-else class="btn-sm green" @click="unbanUser(u._id)">Unban</button>
              <button class="btn-sm" @click="openResetPwd(u)">Reset Pwd</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="section">
      <h3>Rooms</h3>
      <table class="data-table">
        <thead><tr><th>Title</th><th>Owner</th><th>Players</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="r in rooms" :key="r._id">
            <td>{{ r.title }}</td>
            <td>{{ r.ownerUsername }}</td>
            <td>{{ r.players?.length || 0 }}/2</td>
            <td>
              <button class="btn-sm red" @click="deleteRoom(r._id)">Delete</button>
              <button class="btn-sm" @click="openEditRoom(r)">Edit Title</button>
              <button class="btn-sm" @click="resetRoomPwd(r._id)">Clear Pwd</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Reset Password Modal -->
    <div v-if="resetPwdUser" class="modal-overlay" @click.self="resetPwdUser = null">
      <div class="modal">
        <h3>Reset Password for {{ resetPwdUser.username }}</h3>
        <input v-model="newPassword" type="password" placeholder="New password (min 6)" />
        <div v-if="modalError" class="error-msg">{{ modalError }}</div>
        <div class="modal-actions">
          <button class="btn-primary" @click="doResetPwd">Reset</button>
          <button class="btn-secondary" @click="resetPwdUser = null">Cancel</button>
        </div>
      </div>
    </div>

    <!-- Edit Room Title Modal -->
    <div v-if="editRoom" class="modal-overlay" @click.self="editRoom = null">
      <div class="modal">
        <h3>Edit Room Title</h3>
        <input v-model="newRoomTitle" placeholder="New title" maxlength="50" />
        <div v-if="modalError" class="error-msg">{{ modalError }}</div>
        <div class="modal-actions">
          <button class="btn-primary" @click="doEditRoom">Save</button>
          <button class="btn-secondary" @click="editRoom = null">Cancel</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import api from '../api/axios';

export default {
  data() {
    return {
      stats: null, users: [], rooms: [],
      userSearch: '', resetPwdUser: null, newPassword: '',
      editRoom: null, newRoomTitle: '', modalError: '',
    };
  },
  mounted() { this.loadAll(); },
  methods: {
    async loadAll() {
      await Promise.all([this.loadStats(), this.loadUsers(), this.loadRooms()]);
    },
    async loadStats() {
      const res = await api.get('/admin/stats');
      this.stats = res.data;
    },
    async loadUsers() {
      const res = await api.get('/admin/users', { params: { search: this.userSearch } });
      this.users = res.data.users;
    },
    searchUsers() { clearTimeout(this._st); this._st = setTimeout(this.loadUsers, 400); },
    async loadRooms() {
      const res = await api.get('/admin/rooms');
      this.rooms = res.data.rooms;
    },
    async banUser(id) {
      await api.post(`/admin/users/${id}/ban`);
      await this.loadUsers();
    },
    async unbanUser(id) {
      await api.post(`/admin/users/${id}/unban`);
      await this.loadUsers();
    },
    openResetPwd(u) { this.resetPwdUser = u; this.newPassword = ''; this.modalError = ''; },
    async doResetPwd() {
      this.modalError = '';
      if (this.newPassword.length < 6) { this.modalError = 'Min 6 chars'; return; }
      await api.post(`/admin/users/${this.resetPwdUser._id}/reset-password`, { newPassword: this.newPassword });
      this.resetPwdUser = null;
    },
    async deleteRoom(id) {
      if (!confirm('Delete this room?')) return;
      await api.delete(`/admin/rooms/${id}`);
      await this.loadRooms();
    },
    openEditRoom(r) { this.editRoom = r; this.newRoomTitle = r.title; this.modalError = ''; },
    async doEditRoom() {
      this.modalError = '';
      if (this.newRoomTitle.length < 3) { this.modalError = 'Min 3 chars'; return; }
      await api.put(`/admin/rooms/${this.editRoom._id}/title`, { title: this.newRoomTitle });
      this.editRoom = null;
      await this.loadRooms();
    },
    async resetRoomPwd(id) {
      await api.post(`/admin/rooms/${id}/reset-password`);
      await this.loadRooms();
    },
  },
};
</script>

<style scoped>
.admin-page { max-width: 1100px; margin: 0 auto; padding: 24px; }
h2 { color: #e94560; font-size: 1.8rem; margin-bottom: 24px; }
h3 { color: #ccc; font-size: 1.2rem; margin-bottom: 14px; }
.stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px; }
.stat-card { background: #16213e; border-radius: 12px; padding: 24px; text-align: center; border: 1px solid #0f3460; }
.stat-num { font-size: 2.4rem; font-weight: bold; color: #e94560; }
.stat-num.red { color: #ff4d4d; }
.stat-num.green { color: #44cc77; }
.stat-label { color: #888; margin-top: 4px; }
.section { background: #16213e; border-radius: 12px; padding: 24px; border: 1px solid #0f3460; margin-bottom: 24px; }
.search-bar { margin-bottom: 14px; }
.search-bar input { padding: 10px; background: #0f3460; border: 1px solid #1a4a8a; border-radius: 8px; color: white; width: 300px; }
.data-table { width: 100%; border-collapse: collapse; }
.data-table th { padding: 10px 14px; text-align: left; color: #888; border-bottom: 1px solid #0f3460; }
.data-table td { padding: 10px 14px; border-bottom: 1px solid #0a1a30; }
.data-table td.red { color: #ff4d4d; }
.data-table td.green { color: #44cc77; }
.btn-sm { padding: 5px 12px; border-radius: 6px; border: 1px solid #1a4a8a; background: #0f3460; color: #aaa; cursor: pointer; font-size: .85rem; margin-right: 6px; }
.btn-sm:hover { background: #1a4a8a; }
.btn-sm.red { border-color: #e94560; color: #e94560; }
.btn-sm.red:hover { background: #e9456022; }
.btn-sm.green { border-color: #44cc77; color: #44cc77; }
.btn-sm.green:hover { background: #44cc7722; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; z-index: 100; }
.modal { background: #16213e; border-radius: 16px; padding: 32px; width: 380px; border: 1px solid #0f3460; display: flex; flex-direction: column; gap: 14px; }
.modal h3 { color: #e94560; }
.modal input { padding: 10px; background: #0f3460; border: 1px solid #1a4a8a; border-radius: 8px; color: white; }
.modal-actions { display: flex; gap: 10px; }
.btn-primary { flex: 1; padding: 10px; background: #e94560; border: none; border-radius: 8px; color: white; cursor: pointer; }
.btn-secondary { flex: 1; padding: 10px; background: transparent; border: 1px solid #aaa; border-radius: 8px; color: #aaa; cursor: pointer; }
.error-msg { color: #ff4d4d; background: #ff4d4d22; border: 1px solid #ff4d4d; padding: 8px; border-radius: 8px; }
</style>
