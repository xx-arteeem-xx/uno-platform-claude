import { createRouter, createWebHistory } from 'vue-router';
import store from '../store';

const Login = () => import('../views/Login.vue');
const Lobby = () => import('../views/Lobby.vue');
const Room = () => import('../views/Room.vue');
const Game = () => import('../views/Game.vue');
const Admin = () => import('../views/Admin.vue');

const routes = [
  { path: '/login', component: Login, meta: { guest: true } },
  { path: '/', redirect: '/lobby' },
  { path: '/lobby', component: Lobby, meta: { requiresAuth: true } },
  { path: '/room/:id', component: Room, meta: { requiresAuth: true } },
  { path: '/game/:sessionId', component: Game, meta: { requiresAuth: true } },
  { path: '/admin', component: Admin, meta: { requiresAuth: true, requiresAdmin: true } },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach(async (to, from, next) => {
  if (!store.state.user && store.state.token) {
    await store.dispatch('fetchMe');
  }
  if (to.meta.requiresAuth && !store.getters.isLoggedIn) {
    return next('/login');
  }
  if (to.meta.requiresAdmin && !store.getters.isAdmin) {
    return next('/lobby');
  }
  if (to.meta.guest && store.getters.isLoggedIn) {
    return next('/lobby');
  }
  next();
});

export default router;
