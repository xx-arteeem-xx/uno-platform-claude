<template>
  <div id="app-root">
    <nav v-if="isLoggedIn" class="navbar">
      <span class="logo">🃏 UNO Online</span>
      <div class="nav-links">
        <router-link to="/lobby">Lobby</router-link>
        <router-link v-if="isAdmin" to="/admin">Admin</router-link>
        <button class="btn-logout" @click="logout">Logout ({{ user?.username }})</button>
      </div>
    </nav>
    <router-view />
  </div>
</template>

<script>
import { mapGetters, mapState } from 'vuex';
export default {
  computed: {
    ...mapGetters(['isLoggedIn', 'isAdmin']),
    ...mapState(['user']),
  },
  methods: {
    logout() {
      this.$store.dispatch('logout');
      this.$router.push('/login');
    },
  },
};
</script>

<style>
.navbar {
  display: flex; justify-content: space-between; align-items: center;
  padding: 12px 24px; background: #16213e; border-bottom: 2px solid #e94560;
}
.logo { font-size: 1.4rem; font-weight: bold; color: #e94560; }
.nav-links { display: flex; gap: 16px; align-items: center; }
.nav-links a { color: #eee; text-decoration: none; padding: 6px 12px; border-radius: 6px; transition: background .2s; }
.nav-links a:hover, .nav-links a.router-link-active { background: #e94560; }
.btn-logout { background: transparent; border: 1px solid #e94560; color: #e94560; padding: 6px 14px; border-radius: 6px; cursor: pointer; font-size: .9rem; }
.btn-logout:hover { background: #e94560; color: white; }
</style>
