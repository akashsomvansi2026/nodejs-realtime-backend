# Kinora — Family Safety Network

Always close. Always cared for. | Apne, hamesha saath. | Connect. Care. Protect.

Single-repository full-stack family communication platform built with **Node.js (ES Modules)**, **Express 5**, **PostgreSQL / Neon**, **Socket.IO**, **JWT**, **Zod**, **Swagger/OpenAPI**, and **React + Vite** (with a companion Flutter mobile client).

## Local Development

### 1. Install dependencies

```bash
npm install
npm --prefix frontend install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your local PostgreSQL credentials and generated 64-byte hex `JWT_ACCESS_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Never commit `.env`, database credentials, JWT secrets, refresh tokens, or admin passwords.

### 3. Run backend and frontend together

```bash
npm run dev
```

Available scripts from the repository root:

| Script | Description |
| --- | --- |
| `npm run dev` | Runs Express (`nodemon`) and React (`vite`) together with color-coded output |
| `npm run dev:backend` | Runs only the backend API + Socket.IO server |
| `npm run dev:frontend` | Runs only the Vite React dev server |
| `npm run build:frontend` | Builds the React app for production at the root URL |
| `npm run lint:frontend` | Runs `oxlint` on `frontend/` |
| `npm start` | Starts the production Node.js server (also serves `frontend/dist` at the root URL) |
| `npm test` | Runs all Node.js test suites |
| `npm run test:contract` | Runs backend contract tests without requiring a live DB |

### Local URLs

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000`
- Swagger UI: `http://localhost:5000/swagger`
- OpenAPI JSON: `http://localhost:5000/swagger.json`
- Health Check: `http://localhost:5000/api/v1/health`

## Vite Dev Proxy & Base Paths

In development (`/`), Vite proxies:

- `/api` → `http://localhost:5000`
- `/socket.io` → `http://localhost:5000` (with WebSocket upgrade support)

In production (`/web/`), Express serves `frontend/dist` at `/web` with SPA fallback so nested routes (`/web/login`, `/web/register`, `/web/chat`) support direct navigation and browser refresh.

## Production Deployment (Render)

See [`render.yaml`](./render.yaml) for the service build/start commands, health check path (`/api/v1/health`), and required secret environment variables (`DATABASE_URL`, `JWT_ACCESS_SECRET`).

- Production URL: `https://nodejs-realtime-backend.onrender.com`
- Web App: `https://nodejs-realtime-backend.onrender.com/web/`
- Swagger Docs: `https://nodejs-realtime-backend.onrender.com/swagger`

## CI Checks

GitHub Actions (`.github/workflows/ci.yml`) runs:

1. Backend contract tests (`npm run test:contract`)
2. Frontend lint (`npm run lint`) and production build (`npm run build`)

## Kinora family foundation

See [Phase 1 architecture, APIs, tests and deployment notes](docs/PHASE_1.md).
