# NEXCHAT Source Map

Use this file to understand where each part of the source code lives.

## Root

| File / folder | Purpose |
|---|---|
| `README.md` | Full setup guide, API list, environment variables, notes |
| `PRESENTATION.md` | Teacher demonstration script and talking points |
| `SOURCE_MAP.md` | This file: source folder/file map |
| `start-nextchat.bat` | Starts backend and frontend in separate Windows terminals and opens the browser |
| `.gitignore` | Prevents node_modules, env files, build output, and logs from being committed |
| `client/` | React frontend source |
| `server/` | Express + Socket.IO backend source |

## Frontend — `client/`

| File / folder | Purpose |
|---|---|
| `client/.env` | Local frontend environment values |
| `client/.env.example` | Example frontend environment values |
| `client/index.html` | HTML shell for Vite/React |
| `client/package.json` | Frontend dependencies and npm scripts |
| `client/vite.config.js` | Vite config and dev proxy for `/api` and `/socket.io` |
| `client/public/` | Static public assets |
| `client/src/main.jsx` | React entry point |
| `client/src/App.jsx` | React Router routes |
| `client/src/utils.js` | Small UI helper functions |
| `client/src/services/api.js` | Axios instance with JWT interceptor |
| `client/src/context/AuthContext.jsx` | Auth state, login/register/logout, socket connection, presence |
| `client/src/components/ProtectedRoute.jsx` | Protects `/chat` from logged-out users |
| `client/src/components/SidebarLeft.jsx` | Logo, profile, search, conversations, new chat/group buttons, theme toggle |
| `client/src/components/ChatWindow.jsx` | Message list, composer, `@AI` trigger, typing bar, delete/restore controls |
| `client/src/components/RightSidebar.jsx` | Conversation info, members, AI summary, suggestions, recovery panel |
| `client/src/components/Modals.jsx` | New chat, new group, and profile modals |
| `client/src/pages/AuthPage.jsx` | Login and registration page |
| `client/src/pages/ChatPage.jsx` | Main application screen and all frontend state wiring |
| `client/src/styles/main.css` | Complete light/dark responsive styling |

## Backend — `server/`

| File / folder | Purpose |
|---|---|
| `server/.env` | Local backend environment values |
| `server/.env.example` | Example backend environment values |
| `server/package.json` | Backend dependencies and npm scripts |
| `server/server.js` | Express app, HTTP server, Socket.IO server, routes, CORS, rate limit |
| `server/seed-demo.js` | Creates/resets demo users, conversations, and sample messages |
| `server/config/db.js` | MongoDB connection |
| `server/models/User.js` | User schema with hashed password |
| `server/models/Conversation.js` | Direct/group conversation schema |
| `server/models/Message.js` | Message schema with delivery, read, soft-delete, AI metadata |
| `server/models/DeletedMessage.js` | Deleted-message archive/recovery schema |
| `server/models/AIInteraction.js` | AI request/response log schema |
| `server/models/ChatSummary.js` | Stored AI summaries |
| `server/models/Notification.js` | Notification schema |
| `server/controllers/authController.js` | Register, login, current user, profile update |
| `server/controllers/userController.js` | User search/list |
| `server/controllers/conversationController.js` | Conversation create/get/list and membership checks |
| `server/controllers/messageController.js` | Send/get/delete/restore messages and recovery APIs |
| `server/controllers/aiController.js` | AI chat, summary, suggestions, summary history |
| `server/routes/authRoutes.js` | `/api/auth` routes |
| `server/routes/userRoutes.js` | `/api/users` routes |
| `server/routes/conversationRoutes.js` | `/api/conversations` routes |
| `server/routes/messageRoutes.js` | `/api/messages` routes |
| `server/routes/aiRoutes.js` | `/api/ai` routes |
| `server/middleware/authMiddleware.js` | JWT protect middleware |
| `server/middleware/validate.js` | Basic request validation |
| `server/middleware/errorMiddleware.js` | Central error handler |
| `server/services/aiService.js` | LLM API calls for chat, summary, suggestions, action items |
| `server/socket/index.js` | Socket auth, rooms, presence, typing, message/read events |
| `server/utils/generateToken.js` | JWT generation helper |

