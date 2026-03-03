const axios = require('axios');

function internalHeaders() {
  return { 'x-internal-key': process.env.INTERNAL_API_KEY };
}

const authClient = axios.create({ baseURL: process.env.AUTH_SERVICE_URL });
const roomsClient = axios.create({ baseURL: process.env.ROOMS_SERVICE_URL });
const gameClient = axios.create({ baseURL: process.env.GAME_SERVICE_URL });

module.exports = {
  // Auth
  async getUsers(params = {}) {
    const res = await authClient.get('/internal/users', { headers: internalHeaders(), params });
    return res.data;
  },
  async getUserStats() {
    const res = await authClient.get('/internal/stats', { headers: internalHeaders() });
    return res.data;
  },
  async banUser(id) {
    const res = await authClient.post(`/internal/ban/${id}`, {}, { headers: internalHeaders() });
    return res.data;
  },
  async unbanUser(id) {
    const res = await authClient.post(`/internal/unban/${id}`, {}, { headers: internalHeaders() });
    return res.data;
  },
  async resetUserPassword(id, newPassword) {
    const res = await authClient.post(`/internal/reset-password/${id}`, { newPassword }, { headers: internalHeaders() });
    return res.data;
  },
  // Rooms
  async getRooms(params = {}) {
    const res = await roomsClient.get('/internal/list', { headers: internalHeaders(), params });
    return res.data;
  },
  async getRoomCount() {
    const res = await roomsClient.get('/internal/count', { headers: internalHeaders() });
    return res.data;
  },
  async deleteRoom(id) {
    const res = await roomsClient.delete(`/internal/${id}`, { headers: internalHeaders() });
    return res.data;
  },
  async updateRoom(id, data) {
    const res = await roomsClient.put(`/internal/${id}`, data, { headers: internalHeaders() });
    return res.data;
  },
  // Game
  async getActiveSessions() {
    try {
      const res = await gameClient.get('/game/sessions', { headers: internalHeaders() });
      return res.data;
    } catch {
      return [];
    }
  },
};
