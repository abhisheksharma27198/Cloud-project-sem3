# NEXCHAT

NEXCHAT is a real-time multi-user chat application built with the MERN stack (MongoDB, Express.js, React.js, Node.js) and Socket.IO. It includes an integrated AI assistant that can be invoked inside conversations using `@AI`, AI-powered chat summarization, smart suggestions, and a structured deleted-message recovery system.

This project is designed to be practical, understandable, and suitable for a college major-project demonstration. The code is kept modular and intentionally simple (no unnecessary complexity).

## Features

- **User authentication**: Register/login with bcrypt password hashing and JWT auth.
- **Profile**: Name, email, avatar (small image/data URL), bio, logout.
- **Real-time messaging**: Socket.IO-based instant messaging with typing indicators, online/offline presence, delivery/read indicators (basic).
- **1-to-1 and group chats**: Create direct conversations and group conversations.
- **AI assistant in chat**: Mention `@AI` in a message to ask the assistant. The AI response is posted in the same conversation.
- **AI chat summarization**: Generate structured summaries (main points, decisions, tasks, deadlines, responsibilities) for ranges like today/yesterday/last 24 hours/last 7 days.
- **Smart suggestions**: AI-generated reply ideas, next steps, unanswered questions, and task suggestions (shown in the side panel, not auto-sent).
- **Deleted message recovery**:
  - **Delete for me** (hides message for the current user).
  - **Delete for everyone** (sender or group admin; message is soft-deleted and can be restored).
  - **Restore** (sender or group admin) restores the message to the original conversation.
  - Deleted-message archive records stored in MongoDB.
- **Security basics**: Protected API routes, JWT middleware, input validation, basic rate limiting, CORS config, env-based secrets.
- **Modern responsive UI**: Slack/Teams-inspired layout with left sidebar, chat area, right tools panel, dark/light mode.

## Tech Stack

- **Frontend**: React (Vite), React Router, Axios, Socket.IO Client, CSS
- **Backend**: Node.js, Express.js, Socket.IO, JWT, bcryptjs, dotenv
- **Database**: MongoDB + Mongoose
- **AI**: Configurable OpenAI-compatible Chat Completions API (backend-only key)

## Project Structure

```text
NEXCHAT/
  README.md
  .gitignore
  client/                     # React frontend (Vite)
    .env.example
    package.json
    vite.config.js
    index.html
    public/
    src/
      main.jsx                # React entry point
      App.jsx                 # Routes
      utils.js                # Small UI helpers
      services/
        api.js                # Axios instance + auth interceptor
      context/
        AuthContext.jsx        # Auth state + socket connection
      components/
        ProtectedRoute.jsx     # Guards private routes
        SidebarLeft.jsx        # Conversations list / profile / nav
        ChatWindow.jsx         # Messages + composer + @AI trigger
        RightSidebar.jsx       # Members, AI summary/suggestions, recovery
        Modals.jsx             # New chat/group/profile modals
      pages/
        AuthPage.jsx           # Login/Register
        ChatPage.jsx           # Main chat screen (state + wiring)
      styles/
        main.css               # App styling (light/dark)

  server/                     # Express backend
    .env.example
    .gitignore
    package.json
    server.js                 # App entry, HTTP+Socket.IO server
    config/
      db.js                   # MongoDB connection
    models/
      User.js
      Conversation.js
      Message.js
      DeletedMessage.js
      AIInteraction.js
      ChatSummary.js
      Notification.js
    controllers/
      authController.js
      userController.js
      conversationController.js
      messageController.js
      aiController.js
    routes/
      authRoutes.js
      userRoutes.js
      conversationRoutes.js
      messageRoutes.js
      aiRoutes.js
    middleware/
      authMiddleware.js       # JWT protect middleware
      validate.js             # Basic request validation
      errorMiddleware.js      # Central error handler
    services/
      aiService.js            # LLM API calls (chat/summary/suggestions)
    socket/
      index.js                # Socket.IO auth, rooms, presence, events
    utils/
      generateToken.js
```

## Prerequisites

- **Node.js** 18+ (recommended)
- **npm**
- **MongoDB** running locally (or a MongoDB Atlas URI)
- An AI API key for an OpenAI-compatible chat completions endpoint (optional but required for AI features)

## Setup & Run (Local)

### 1. Clone / open the project

Place the project in a folder like `C:\Users\HP\NextChat` (already done if you are reading this).

### 2. Backend setup

```powershell
cd C:\Users\HP\NextChat\server
npm install
copy .env.example .env
```

Edit `server/.env` and set real values:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/nextchat
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173

AI_API_KEY=your_real_api_key
AI_MODEL=gpt-4o-mini
AI_API_URL=https://api.openai.com/v1/chat/completions
AI_MAX_CONTEXT_MESSAGES=20
```

Start the backend:

```powershell
npm run dev
```

The server runs on `http://localhost:5000`.

### 3. Frontend setup

Open a new terminal:

```powershell
cd C:\Users\HP\NextChat\client
npm install
copy .env.example .env
npm run dev
```

The frontend runs on `http://localhost:5173`.

> The Vite dev server proxies `/api` and `/socket.io` to `http://localhost:5000`, so local development works without extra CORS tweaks.

## Environment Variables

### Server (`server/.env`)
- `PORT` - API/server port (default 5000)
- `MONGO_URI` - MongoDB connection string
- `JWT_SECRET` - secret for signing JWTs (use a long random value)
- `CLIENT_URL` - frontend origin for CORS
- `AI_API_KEY` - AI provider API key (**keep on server only**)
- `AI_MODEL` - model name (e.g. `gpt-4o-mini`)
- `AI_API_URL` - OpenAI-compatible chat completions endpoint
- `AI_MAX_CONTEXT_MESSAGES` - how many recent messages to include as context

### Client (`client/.env`)
- `VITE_API_URL` - API base (default `http://localhost:5000/api`)

## How to Use

1. Register two users (use two browsers/incognito windows).
2. Login and create a direct chat or a group.
3. Send real-time messages.
4. Type `@AI <your question>` to invoke the assistant (example: `@AI suggest a backend architecture for this chat app`).
5. Open the right panel **AI Tools** tab to generate a summary or smart suggestions.
6. Use the message menu (`Ã¢â€¹Â¯`) to delete for me / delete for everyone, and use the **Recovery** tab to restore.

## API Endpoints (Summary)

### Auth
- `POST /api/auth/register` - register
- `POST /api/auth/login` - login
- `GET /api/auth/me` - current user (protected)
- `PUT /api/auth/profile` - update profile (protected)

### Users
- `GET /api/users?search=` - list/search users (protected)

### Conversations
- `POST /api/conversations` - create/get 1-to-1 `{ memberId }`
- `POST /api/conversations/group` - create group `{ name, memberIds }`
- `GET /api/conversations` - my conversations
- `GET /api/conversations/:id` - conversation details

### Messages
- `GET /api/messages/:conversationId` - get messages
- `POST /api/messages/:conversationId` - send message `{ content }`
- `DELETE /api/messages/:messageId` - delete `{ scope: "me" | "everyone" }`
- `POST /api/messages/:messageId/restore` - restore deleted-for-everyone message
- `GET /api/messages/:conversationId/deleted` - deleted message archive/recovery list
- `DELETE /api/messages/deleted/:deletedId/permanent` - remove a personal archive record

### AI
- `POST /api/ai/chat` - invoke assistant `{ conversationId, prompt }`
- `POST /api/ai/summary` - summarize `{ conversationId, range|from|to }`
- `GET /api/ai/suggestions/:conversationId` - smart suggestions
- `GET /api/ai/summaries/:conversationId` - summary history

## Postman Testing (Quick)

1. **Register**: `POST http://localhost:5000/api/auth/register`
   ```json
   { "name": "Alice", "email": "alice@example.com", "password": "secret123" }
   ```
2. **Login**: `POST /api/auth/login` and copy `token`.
3. For protected routes set header: `Authorization: Bearer <token>`.
4. **Create conversation**: `POST /api/conversations` with `{ "memberId": "<otherUserId>" }`.
5. **Send message**: `POST /api/messages/<conversationId>` with `{ "content": "Hello team" }`.
6. **AI chat**: `POST /api/ai/chat` with `{ "conversationId": "...", "prompt": "Summarize the discussion" }`.
7. **Summary**: `POST /api/ai/summary` with `{ "conversationId": "...", "range": "last24h" }`.
8. **Delete for everyone**: `DELETE /api/messages/<messageId>` with `{ "scope": "everyone" }`.
9. **Restore**: `POST /api/messages/<messageId>/restore`.

## Socket.IO Events

Client emits:
- `conversation:join` `{conversationId}`
- `conversation:leave` `{conversationId}`
- `typing:start` / `typing:stop` `{conversationId}`
- `message:send` `{conversationId, content}` (ack)
- `message:read` `{conversationId, messageIds}`

Server emits:
- `presence:update` `{ userId, isOnline, onlineUsers }`
- `message:new` `{ conversationId, message }`
- `message:deleted` `{ conversationId, messageId, scope }`
- `message:restored` `{ conversationId, message }`
- `message:read` `{ conversationId, messageIds, userId }`
- `typing:start` / `typing:stop`

## Security & Confidentiality Notes (Important)

- Passwords are hashed with bcrypt; JWTs are used for auth.
- The AI API key is stored in the server `.env` and is never sent to the frontend.
- **AI privacy disclosure**: when a user invokes `@AI`, summary, or suggestions, relevant conversation content is sent to the configured AI provider to generate a response. Do not use real confidential data without proper consent/policy.
- Deleted-message access is restricted to conversation members; restore/delete-for-everyone is limited to the sender or group admin.
- This project implements practical security basics but **does not claim end-to-end encryption**.

## Limitations / Future Improvements

- File attachments (currently UI placeholder not implemented as upload storage).
- Full end-to-end encryption (not implemented).
- Message pagination/infinite scroll for very large chats.
- Refresh-token/session rotation and stricter rate limits per route.
- Production-grade file storage for avatars (S3/Cloudinary) instead of small data URLs.
- Rich message search and admin management UI.

## License

Educational/project use.

