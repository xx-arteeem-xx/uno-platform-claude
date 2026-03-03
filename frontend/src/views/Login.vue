<template>
  <div class="auth-page">
    <div class="auth-card">
      <h1>🃏 UNO Online</h1>
      <div class="tabs">
        <button :class="{ active: mode === 'login' }" @click="mode = 'login'">Login</button>
        <button :class="{ active: mode === 'register' }" @click="mode = 'register'">Register</button>
      </div>
      <div v-if="error" class="error-msg">{{ error }}</div>
      <form @submit.prevent="submit">
        <input v-model="username" type="text" placeholder="Username" required minlength="3" maxlength="20" />
        <input v-model="password" type="password" placeholder="Password" required minlength="6" />
        <button type="submit" :disabled="loading" class="btn-primary">
          {{ loading ? 'Please wait...' : (mode === 'login' ? 'Login' : 'Register') }}
        </button>
      </form>
    </div>
  </div>
</template>

<script>
import { mapState } from 'vuex';
export default {
  data() {
    return { mode: 'login', username: '', password: '' };
  },
  computed: mapState(['loading', 'error']),
  methods: {
    async submit() {
      this.$store.commit('CLEAR_ERROR');
      const action = this.mode === 'login' ? 'login' : 'register';
      const ok = await this.$store.dispatch(action, { username: this.username, password: this.password });
      if (ok) this.$router.push('/lobby');
    },
  },
};
</script>

<style scoped>
.auth-page { display: flex; justify-content: center; align-items: center; min-height: 100vh; }
.auth-card { background: #16213e; padding: 40px; border-radius: 16px; width: 360px; box-shadow: 0 8px 32px rgba(0,0,0,.4); }
h1 { text-align: center; font-size: 1.8rem; margin-bottom: 24px; color: #e94560; }
.tabs { display: flex; gap: 8px; margin-bottom: 20px; }
.tabs button { flex: 1; padding: 10px; border: 1px solid #0f3460; background: #0f3460; color: #aaa; border-radius: 8px; cursor: pointer; }
.tabs button.active { background: #e94560; border-color: #e94560; color: white; }
form { display: flex; flex-direction: column; gap: 14px; }
input { padding: 12px; background: #0f3460; border: 1px solid #1a4a8a; border-radius: 8px; color: white; font-size: 1rem; }
input:focus { outline: none; border-color: #e94560; }
.btn-primary { padding: 12px; background: #e94560; border: none; border-radius: 8px; color: white; font-size: 1rem; font-weight: bold; cursor: pointer; }
.btn-primary:disabled { opacity: .6; cursor: not-allowed; }
.error-msg { background: #ff4d4d22; border: 1px solid #ff4d4d; padding: 10px; border-radius: 8px; color: #ff4d4d; margin-bottom: 12px; }
</style>
