import { createStore } from 'vuex';
import api from '../api/axios';

export default createStore({
  state: {
    user: null,
    token: localStorage.getItem('uno_token') || null,
    rooms: [],
    currentRoom: null,
    gameSession: null,
    gameHand: [],
    gameTopCard: null,
    gameCurrentColor: null,
    gameCurrentTurn: null,
    gameOpponentCardCount: 0,
    gameDrawPileCount: 0,
    gameOver: null,
    loading: false,
    error: null,
  },
  getters: {
    isLoggedIn: s => !!s.token,
    isAdmin: s => s.user?.role === 'admin',
    currentUser: s => s.user,
  },
  mutations: {
    SET_TOKEN(state, token) {
      state.token = token;
      if (token) localStorage.setItem('uno_token', token);
      else localStorage.removeItem('uno_token');
    },
    SET_USER(state, user) { state.user = user; },
    SET_ROOMS(state, rooms) { state.rooms = rooms; },
    SET_CURRENT_ROOM(state, room) { state.currentRoom = room; },
    SET_GAME_SESSION(state, session) { state.gameSession = session; },
    SET_GAME_STATE(state, gs) {
      if (gs.hand !== undefined) state.gameHand = gs.hand;
      if (gs.topCard !== undefined) state.gameTopCard = gs.topCard;
      if (gs.currentColor !== undefined) state.gameCurrentColor = gs.currentColor;
      if (gs.currentTurn !== undefined) state.gameCurrentTurn = gs.currentTurn;
      if (gs.opponentCardCount !== undefined) state.gameOpponentCardCount = gs.opponentCardCount;
      if (gs.drawPileCount !== undefined) state.gameDrawPileCount = gs.drawPileCount;
    },
    SET_GAME_OVER(state, data) { state.gameOver = data; },
    SET_LOADING(state, v) { state.loading = v; },
    SET_ERROR(state, e) { state.error = e; },
    CLEAR_ERROR(state) { state.error = null; },
  },
  actions: {
    async login({ commit }, { username, password }) {
      commit('SET_LOADING', true);
      commit('CLEAR_ERROR');
      try {
        const res = await api.post('/auth/login', { username, password });
        commit('SET_TOKEN', res.data.token);
        commit('SET_USER', res.data.user);
        return true;
      } catch (err) {
        commit('SET_ERROR', err.response?.data?.error || 'Login failed');
        return false;
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async register({ commit }, { username, password }) {
      commit('SET_LOADING', true);
      commit('CLEAR_ERROR');
      try {
        const res = await api.post('/auth/register', { username, password });
        commit('SET_TOKEN', res.data.token);
        commit('SET_USER', res.data.user);
        return true;
      } catch (err) {
        commit('SET_ERROR', err.response?.data?.error || 'Registration failed');
        return false;
      } finally {
        commit('SET_LOADING', false);
      }
    },
    async fetchMe({ commit }) {
      try {
        const res = await api.get('/auth/me');
        commit('SET_USER', res.data);
      } catch {
        commit('SET_TOKEN', null);
        commit('SET_USER', null);
      }
    },
    logout({ commit }) {
      commit('SET_TOKEN', null);
      commit('SET_USER', null);
    },
    async fetchRooms({ commit }) {
      try {
        const res = await api.get('/rooms/');
        commit('SET_ROOMS', res.data);
      } catch (err) {
        commit('SET_ERROR', 'Failed to load rooms');
      }
    },
    async createRoom({ commit }, data) {
      const res = await api.post('/rooms/', data);
      commit('SET_CURRENT_ROOM', res.data.room);
      return res.data.room;
    },
    async joinRoom({ commit }, { id, password }) {
      const res = await api.post(`/rooms/${id}/join`, { password });
      commit('SET_CURRENT_ROOM', res.data.room);
      return res.data.room;
    },
    async leaveRoom({ commit, state }) {
      if (state.currentRoom) {
        await api.post(`/rooms/${state.currentRoom._id}/leave`);
        commit('SET_CURRENT_ROOM', null);
      }
    },
  },
});
