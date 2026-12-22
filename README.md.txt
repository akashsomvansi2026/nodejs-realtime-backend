# Node.js Real-Time Backend

A modular backend application built with Node.js, Express.js, PostgreSQL and Socket.IO, following a layered Clean Architecture approach.

## Features

- RESTful API architecture
- PostgreSQL database integration
- Automatic database migrations
- Default admin account seeding
- JWT access token authentication
- Refresh token rotation
- Role-based access control (RBAC)
- Argon2id password hashing
- Zod request validation
- SQL injection prevention using parameterized queries
- Automatic Swagger API documentation
- Authenticated Socket.IO connections
- Real-time private messaging
- Persistent chat conversations
- Message deduplication
- Paginated chat history
- API and socket rate limiting
- Centralized error handling
- Graceful server shutdown

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express.js | REST API framework |
| PostgreSQL | Database |
| Socket.IO | Real-time communication |
| Zod | Schema validation |
| JWT | Authentication |
| Argon2 | Password hashing |
| Swagger | API documentation |
| Helmet | HTTP security |
| Nodemon | Development server |

## Architecture

The project separates controllers, services, repositories, validators, middleware, database migrations and WebSocket communication.

REST API flow:

Routes → Controllers → Services → Repositories → PostgreSQL

WebSocket flow:

Gateway → Middleware → Event Router → Socket Controller → Service → Repository → PostgreSQL → Emitter

## Getting Started

### Prerequisites

- Node.js
- PostgreSQL
- npm
- Git

### Installation

```bash
git clone https://github.com/akashsomvansi2026/nodejs-realtime-backend.git

cd nodejs-realtime-backend

npm install
```

### Environment Configuration

Copy `.env.example` to `.env` and configure your database credentials.

Generate a JWT secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Create a PostgreSQL database named `node_backend`.

### Run the Application

```bash
npm run dev
```

Database migrations execute automatically during server startup.

## Server Endpoints

| Service | URL |
|---|---|
| REST API | http://localhost:5000 |
| Swagger | http://localhost:5000/swagger |
| Socket.IO | http://localhost:5000 |
| Health Check | http://localhost:5000/api/v1/health |

## WebSocket Events

| Event | Description |
|---|---|
| connection:success | Authenticated connection confirmation |
| app:ping | Server connectivity test |
| app:pong | Connectivity response |
| message:send | Send a private message |
| message:receive | Receive a private message |
| session:expired | Authentication session expired |

## Development Roadmap

- Online/offline presence
- Last seen
- Typing indicators
- Message delivery and read receipts
- Offline message synchronization
- Redis integration
- AsyncAPI documentation
- Automated integration testing
- Production deployment

## Author

**Akash Singh**

- GitHub: https://github.com/akashsomvansi2026
- Portfolio: https://akashdreamer.uk

## Project Status

Under active development as a backend engineering and real-time communication learning project.