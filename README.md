# 🃏 UNO Online Platform

Production-ready MVP микросервисная платформа для онлайн-игры UNO.

## 🚀 Быстрый старт

```bash
# 1. Склонировать или скопировать проект
cd uno-platform

# 2. Настроить переменные окружения
cp .env.example .env
# Отредактировать .env — изменить секреты!

# 3. Запустить всё одной командой
docker compose up -d --build

# 4. Открыть браузер
open http://localhost
```

## 🔑 Admin-аккаунт

| Поле | Значение |
|------|----------|
| Username | `codex-uno-admin` |
| Password | `qweasdzxc` |
| URL | http://localhost/admin |

## 🏗 Архитектура

```
Browser → Nginx (port 80)
  ├── /api/auth   → auth:3001    (Express + MongoDB + JWT)
  ├── /api/rooms  → rooms:3002   (Express + MongoDB)
  ├── /api/mdm    → mdm:3003     (Express + MongoDB)
  ├── /api/admin  → admin:3004   (Express + inter-service HTTP)
  ├── /api/game   → game1:3005   (Express + Socket.IO + Redis)
  │               → game2:3005   (2nd instance, ip_hash LB)
  └── /           → frontend:80  (Vue 3 SPA)
```

## 📦 Сервисы

| Сервис | Порт | Описание |
|--------|------|----------|
| auth | 3001 | Аутентификация, JWT, роли |
| rooms | 3002 | Управление комнатами |
| mdm | 3003 | Статические данные (admin only) |
| admin | 3004 | Панель администратора |
| game1 | 3005 | Игровой сервис (instance 1) |
| game2 | 3005 | Игровой сервис (instance 2) |
| frontend | 80 | Vue 3 SPA |
| mongodb | 27017 | База данных |
| redis | 6379 | Socket.IO adapter |
| nginx | 80 | Reverse proxy + балансировка |

## 🧪 Smoke Tests

После запуска smoke-tests контейнер автоматически проверяет:
- Health всех сервисов
- Логин admin
- CRUD комнат
- Admin panel stats
- Game service WebSocket

```bash
# Посмотреть результаты smoke tests
docker compose logs smoke-tests
```

## 📡 Примеры API запросов

```bash
# Логин
curl -X POST http://localhost/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"codex-uno-admin","password":"qweasdzxc"}'

# Получить токен (сохранить в TOKEN)
export TOKEN=$(curl -s -X POST http://localhost/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"codex-uno-admin","password":"qweasdzxc"}' | grep -o '"token":"[^"]*' | cut -d'"' -f4)

# Список комнат
curl -H "Authorization: Bearer $TOKEN" http://localhost/api/rooms/

# Создать комнату
curl -X POST http://localhost/api/rooms/ \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"My Room","isPrivate":false,"settings":{"rulesMode":0}}'

# Admin stats
curl -H "Authorization: Bearer $TOKEN" http://localhost/api/admin/stats

# MDM entries
curl -H "Authorization: Bearer $TOKEN" http://localhost/api/mdm/entries

# Health checks
curl http://localhost/health
curl http://localhost/api/auth/health
curl http://localhost/api/rooms/health
curl http://localhost/api/mdm/health
curl http://localhost/api/admin/health
curl http://localhost/api/game/health
```

## 🔧 Управление

```bash
# Статус контейнеров
docker compose ps

# Логи всех сервисов
docker compose logs -f

# Логи конкретного сервиса
docker compose logs -f auth

# Перезапуск сервиса
docker compose restart auth

# Остановить всё
docker compose down

# Удалить данные
docker compose down -v
```

## 🎮 Как играть

1. Зарегистрироваться или войти
2. Создать комнату или присоединиться к существующей
3. Дождаться второго игрока
4. Владелец комнаты нажимает "Start Game"
5. Играть UNO 1v1!

## 🃏 Правила UNO

**Simple Mode (0):** Стандартная колода 108 карт: числа 0-9, +2, Skip, Reverse, Wild, Wild+4

**Advanced Mode (1):** Меньшая колода, числа 0-5, +2, Skip + 50% wild-карт
