# Pulse Chat — Real-time Chat Application

A full-stack real-time chat application built with React, Node.js, Express and Socket.IO. The interface uses a premium forest-green and yellow-green visual system.

## Features
- Account registration and login using full name + 10-digit Indian mobile number (no email, password, OTP or SMS)
- Public channels and direct messages
- Real-time message delivery with Socket.IO
- Online/offline presence indicators
- Typing indicators
- Message history persisted to a local JSON store
- Responsive, mobile-friendly layout
- Server-side input validation, JWT authentication, and rate limiting

## Requirements
- Node.js 20+
- npm

## Run locally

Open two terminals.

### 1. Backend
```powershell
cd server
Copy-Item .env.example .env
npm install
npm run dev
```

### 2. Frontend
```powershell
cd client
Copy-Item .env.example .env
npm install
npm run dev
```

Open http://localhost:5173.

Create an account from the sign-in screen using your full name and 10-digit mobile number. To sign in later, enter the same name and mobile number. Channels are created automatically. Register a second account in another browser/private window to test direct messages, presence and typing indicators.

## Environment

### `server/.env`
- `PORT=4000`
- `CLIENT_ORIGIN=http://localhost:5173`
- `JWT_SECRET=replace-with-a-long-random-secret`

### `client/.env`
- `VITE_API_URL=http://localhost:4000`
- `VITE_SOCKET_URL=http://localhost:4000`

## Production deployment

WebSockets require a persistent Node server. Deploy `server` to Render, Railway, Fly.io or another Node host that supports WebSockets. Set `CLIENT_ORIGIN` to the deployed frontend URL and set a strong `JWT_SECRET`.

Deploy `client` to Vercel. Set:
- `VITE_API_URL=https://YOUR-BACKEND-DOMAIN`
- `VITE_SOCKET_URL=https://YOUR-BACKEND-DOMAIN`

Build command: `npm run build`  
Output directory: `dist`

The frontend is a Vite SPA. The backend uses Socket.IO and should not be deployed as a Vercel serverless function.

## Notes
The server stores data in `server/data/store.json`. This is suitable for a small demo/development deployment. For production scale, replace the JSON store with PostgreSQL or MongoDB and use a shared presence adapter such as the Socket.IO Redis adapter when running multiple instances.


## Authentication note
Mobile numbers are not verified because this project intentionally does not send OTPs or SMS. Name + mobile matching is suitable for a demo or trusted private environment, not public production identity verification. Anyone who knows another user's name and mobile number could potentially sign in as them. Use a verified authentication method before opening the app to the public.
