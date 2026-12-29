# NEXCHAT â€“ Teacher Presentation Guide

This file explains exactly how to demonstrate NEXCHAT in front of a teacher.

## 1. Before the demonstration

Make sure these are true:

1. VS Code is open on:
   ```text
   C:\Users\HP\NextChat
   ```
2. Backend is running:
   ```text
   http://localhost:5000/api/health
   ```
   Expected response:
   ```json
   {"status":"ok","mongo":"connected","aiConfigured":false}
   ```
3. Frontend is running:
   ```text
   http://localhost:5173
   ```
4. MongoDB is running on the machine.

If the servers are not running, double-click:

```text
C:\Users\HP\NextChat\start-nextchat.bat
```

Optional: create demo accounts and sample chats:

```powershell
cd C:\Users\HP\NextChat\server
npm run seed:demo
```

Demo logins:

| Name | Email | Password |
|---|---|---|
| Alice | alice@nextchat.demo | demo123 |
| Bob | bob@nextchat.demo | demo123 |
| Carla | carla@nextchat.demo | demo123 |

---

## 2. 6â€“8 minute demonstration script

### Step 1 â€“ Show the project structure (30 seconds)
In VS Code, expand:

```text
client\src
server\controllers
server\models
server\routes
server\services
server\socket
```

Say:

> The frontend is React with Vite. The backend is Express with Socket.IO. MongoDB stores users, conversations, messages, deleted messages, AI interactions, summaries, and notifications.

---

### Step 2 â€“ Open the application (30 seconds)
Open:

```text
http://localhost:5173
```

Show the login/register page.

Say:

> Authentication uses bcrypt password hashing and JWT tokens. The token is sent with protected API requests.

---

### Step 3 â€“ Login with two users (1 minute)
1. In the normal browser window, login as:
   ```text
   alice@nextchat.demo / demo123
   ```
2. Open an incognito window or a second browser.
3. Login as:
   ```text
   bob@nextchat.demo / demo123
   ```

Say:

> Two separate logged-in sessions are open, which allows us to test real-time messaging.

---

### Step 4 â€“ Real-time chat (1.5 minutes)
1. In Alice's window, click **+ New Chat**.
2. Search for `Bob`.
3. Open the direct conversation.
4. Send:
   ```text
   Hi Bob, the backend is connected.
   ```
5. In BobÃ¢â‚¬â„¢s incognito window, reply:
   ```text
   Yes, I received it instantly.
   ```

Show:
- sender name
- timestamp
- read/delivery ticks
- online dot
- typing indicator by typing without sending

Say:

> Messages are sent through Socket.IO rooms, and chat history is saved in MongoDB.

---

### Step 5 â€“ Group conversation (1 minute)
1. Click **+ Group**.
2. Name it:
   ```text
   Project Demo Group
   ```
3. Select Carla and Bob.
4. Create the group.
5. Send a few messages.

Say:

> Group conversations use member authorization. Only members can read or write messages in the group.

---

### Step 6 â€“ AI invocation `@AI` (1 minute)
In the group or direct chat, send:

```text
@AI Suggest a backend architecture for this chat application.
```

If `AI_API_KEY` is configured, the AI response appears in the same conversation and is visible to both users.

If it is not configured, show the clear error and explain:

> The AI module is implemented. It calls a real LLM API from the backend. To enable it, the teacher only needs to add an API key to server\.env. No key is exposed in frontend code.

---

### Step 7 â€“ Summary and suggestions (1 minute)
In the right panel:

1. Click **AI Tools**.
2. Click **Summarize**.
3. Show the structured sections:
   - main discussion points
   - decisions
   - pending tasks
   - deadlines
   - responsibilities
4. Click **Generate suggestions**.

Say:

> Summaries and suggestions are separate AI modules. Suggestions are only shown in the side panel and are never sent automatically.

---

### Step 8 â€“ Deleted-message recovery (1.5 minutes)
1. Hover over a message and click `Ã¢â€¹Â¯`.
2. Click **Delete for me**.
   - Show it disappears only for that user.
3. On another message, click `Ã¢â€¹Â¯` Ã¢â€ â€™ **Delete for everyone**.
   - Show the placeholder in both sessions.
4. In the right panel, click **Recovery** tab.
5. As sender/admin, click **Restore**.
   - Show the message comes back.

Say:

> Delete for me is a personal hide. Delete for everyone is a soft delete stored in the DeletedMessages collection. Only the sender or a group admin can restore it.

---

### Step 9 â€“ Theme and responsive UI (30 seconds)
1. Toggle dark/light mode using the moon/sun button.
2. Resize the browser window to show responsive layout.

Say:

> The UI is responsive and supports both dark and light themes.

---

## 3. Important talking points

### Architecture
- React frontend: `client\src`
- Express backend: `server\server.js`
- Socket.IO: `server\socket\index.js`
- AI service: `server\services\aiService.js`
- MongoDB models: `server\models`

### Collections
- `users`
- `conversations`
- `messages`
- `deletedmessages`
- `aiinteractions`
- `chatsummaries`
- `notifications`

### Security
- bcrypt password hashing
- JWT authentication
- protected REST routes
- member-only conversation access
- API key stored only in backend `.env`
- sender/admin-only restore permissions
- no false claim of end-to-end encryption

### AI disclosure
Say:

> When AI features are used, relevant conversation context is sent to the configured AI provider. This is disclosed in the UI and README.

---

## 4. If something goes wrong during demo

### Backend not responding
```powershell
cd C:\Users\HP\NextChat\server
npm run dev
```

### Frontend not opening
```powershell
cd C:\Users\HP\NextChat\client
npm run dev
```

Then open:

```text
http://localhost:5173
```

### MongoDB not connected
Check the Windows service:

```powershell
Get-Service MongoDB
```

Start it if stopped:

```powershell
Start-Service MongoDB
```

### AI features failing
Add a real key to:

```text
C:\Users\HP\NextChat\server\.env
```

```env
AI_API_KEY=your_real_api_key
```

Then restart the backend.

---

## 5. Short final conclusion to say

> NEXCHAT is a complete MERN-stack real-time chat application with authentication, group messaging, Socket.IO live updates, an integrated AI assistant, AI summaries, smart suggestions, and a structured deleted-message recovery system. The backend is modular, the frontend is responsive, and all configuration secrets stay on the server.

