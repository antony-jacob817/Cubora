<div align="center">

# <img src="./public/favicon.png" width="32" height="36" align="absmiddle" /> Cubora | AI-Powered Speedcubing Ecosystem

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://cubora-web.vercel.app)
[![API Status](https://img.shields.io/badge/API-Render-46E3B7?style=flat-square&logo=render&logoColor=black)](https://cubora-api.onrender.com/api/health)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Real--Time-010101?style=flat-square&logo=socketdotio&logoColor=white)](https://socket.io/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)

**Scan any scrambled 3×3 with OpenCV, watch optimal Kociemba 3D solutions, race cubers live over WebSockets with Elo matchmaking, sync official WCA Personal Bests, and analyze every solve phase in one unified platform.**

[🚀 Launch Live App](https://cubora-web.vercel.app) · [🩺 API Health Check](https://cubora-api.onrender.com/api/health) · [📦 Repository](https://github.com/antony-jacob817/Cubora)

<sub>*Note: The backend runs on Render's free tier, so the first request after ~15 minutes of inactivity may take 30–50 seconds to wake up.*</sub>

![Cubora Cover](./public/cover.png)

</div>

---

## 🚀 Highlights & Core Modules

### ⚔️ 1. Real-Time Multiplayer Arena (Socket.IO + Elo)
* **Live Ranked Matchmaking & Private Rooms:** Queue into Elo-matched Best-of-3 battles, create shareable 6-character room codes (`PrivateRoomLobby`), or race adaptive Ghost opponents when queuing solo.
* **Synchronized Race HUD (`LiveRaceArena`):** Shared scrambles, real-time opponent status indicators, focus-loss telemetry, rematch handshakes, and post-match Elo breakdowns (`MatchSummaryModal`).
* **Server-Authoritative Anti-Cheat:** Baseline pace validation, automatic anomaly flagging, match reporting, and real-time socket kick for suspended accounts.

### 📸 2. Computer Vision Cube Scanner & Manual Override
* **Guided 6-Face Scanning:** Live camera pipeline powered by OpenCV (`public/opencv.js`, `colorDetector.ts`) with real-time sticker detection and orientation prompts.
* **Interactive Color Correction:** Tap-to-override 3×3 grid (`ColorCorrection.tsx`) backed by `cubeValidator.ts` to verify color counts, corner parity, and edge orientation before solving.

### 🧩 3. 3D Kociemba Solver & Interactive Playback
* **Optimal Two-Phase Solver:** Backend `solverEngine.js` (`cubejs`) computes near-optimal move sequences and persists scan history (`CubeScan`).
* **Interactive 3D Cube (`React Three Fiber`):** Smooth cubie rotation animations (`AnimatedCube`, `CubeViewer`, `Cubie`) with Play, Pause, Step Forward/Backward, and playback speed controls.

### ⏱️ 4. WCA-Standard Timer, Analytics & AI Coach
* **Official Inspection Flow:** 15-second WCA countdown with voice cues (`8s.m4a`, `12s.m4a`, `cheer.mp3`), `+2` / `DNF` penalties, session management, and rolling averages (`Ao5`, `Ao12`, `Ao50`, `Ao100`).
* **Analytics Dashboard:** Interactive Recharts trend lines, solve distributions, method comparisons, and phase breakdown metrics.
* **AI Coaching Engine (`coachingEngine.ts`):** Diagnoses bottleneck splits across solving phases and recommends focused drills based on recent session consistency.

### 🎓 5. Cube Academy & Algorithm Trainer
* **5 Structured Method Tracks:** Curated JSON curricula covering **Beginner Method**, **Simplified CFOP**, **CFOP Mastery**, **Roux Method**, and **ZZ Method**.
* **Interactive Practice:** Visual 3D `LessonPlayer`, dedicated `AlgPracticeTimer`, and server-synced progress tracking (`LearningProgress`).

### 👥 6. Community Hub, WCA Verification & Achievements
* **Social Feed & Verified PBs:** Share solves, algorithms, and discussions with nested comment threads and likes. Leaderboard PBs are verified server-side directly against owned `SolveHistory` records.
* **Official WCA OAuth Sync:** Connect a World Cube Association account (`wcaService.js`) to display verified WCA badges (`WcaVerifiedBadge`) and sync official competition single/average PBs.
* **Daily Challenges & Achievements:** Automated daily challenge rotation (`challengePool.js`), tiered unlockable achievements, equippable profile badges, and custom cubing avatars (`public/Avatars/`).

### 🔐 7. Security, Identity & Admin Console
* **Multi-Provider Authentication:** Email/password with HMAC-SHA256 OTP verification via the **Brevo HTTPS Transactional Email API**, **Google OAuth 2.0**, and **WCA OAuth** with atomic single-use exchange codes.
* **Dedicated Admin Console (`/admin`):** Role-isolated moderation dashboard (`AdminOverviewTab`, `AdminUsersTab`, `AdminReportsTab`, `AdminCommunityTab`) with audit logging (`AdminLog`), Elo resets, and instant socket disconnection on account suspension.
* **Responsive Craft & Multi-Theme UI:** 5 adaptive themes (Graphite, Electric Blue, Deep Purple, Matte Black, Light Mode) with dynamic favicons, glassmorphic popovers, zero-orphan responsive grids, and a slideable 3-slice spinning `MobileRadialMenu` featuring smooth card-to-page transitions.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS, Framer Motion, TanStack Query, React Router |
| **3D & Vision** | Three.js, `@react-three/fiber`, `@react-three/drei`, OpenCV.js (`@techstark/opencv-js`), Recharts, Lucide Icons |
| **Backend** | Node.js, Express 5, Socket.IO, MongoDB, Mongoose, `cubejs` (Kociemba Solver) |
| **Auth & Integrations** | JWT (`HS256`), Bcryptjs, Google OAuth 2.0, WCA OAuth API, Brevo HTTPS Email API |
| **Security & Delivery** | Helmet, Express Rate Limit (per-user & IP keying), Custom Recursive NoSQL/Prototype Sanitizer, Gzip/Brotli Build Compression, Vercel + Render |

---

## 🛡️ Security Architecture

Cubora is hardened for public production traffic:
* **Cryptographic & Auth Controls:** `HS256` algorithm pinning on every `jwt.sign` / `jwt.verify`, production `JWT_SECRET` length enforcement (`>= 32` chars), `128`-char password cap (bcrypt DoS prevention), timing-safe HMAC-SHA256 OTP verification with atomic 5-attempt lockout, and password/confirmation re-auth on account deletion.
* **Injection & Abuse Prevention:** Express 5-compatible recursive sanitizer stripping `$`, `.`, `__proto__`, `constructor`, and `prototype` across `req.body`, `req.params`, and read-only `req.query`; `ObjectId.isValid` guards on every ID route; strict avatar path allowlisting; and finite numeric bounds on all solve times.
* **Tiered Rate Limiting:** Per-user JWT-keyed global & write limiters (CGNAT / shared Wi-Fi safe), tight IP-keyed auth/OTP limiters, Brevo daily email budget guard, and per-socket action throttling.
* **HTTP & Frontend Hardening:** Strict exact-origin CORS, zero `dangerouslySetInnerHTML`/`eval` sinks, and `vercel.json` security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`).

---

## 📂 Project Structure

```text
cubora/
├── cubora-backend/
│   └── src/
│       ├── config/          # MongoDB connection (db.js)
│       ├── controllers/     # auth, admin, achievements, community, learning, multiplayer, notifications, settings, solves
│       ├── middleware/      # JWT auth, requireAdmin, tiered rateLimiters
│       ├── models/          # User, SolveHistory, CubeScan, Match, CommunityPost, Comment, Achievement, Challenge, Notification, LearningProgress, UserSettings, AdminLog
│       ├── routes/          # Modular Express REST API routes
│       ├── scripts/         # Maintenance & pre-launch DB utilities
│       ├── services/        # multiplayerSocket, solverEngine, emailService (Brevo), googleAuthService, wcaService, oauthExchangeStore
│       ├── utils/           # academyCatalog.json, adminConfig, challengePool, eloEngine, safeError
│       └── server.js        # Express 5 + Socket.IO entrypoint & security middleware
├── public/
│   ├── Avatars/             # Built-in cuber avatar presets
│   ├── opencv.js            # Client-side OpenCV runtime
│   ├── *.m4a / cheer.mp3    # WCA inspection voice cues & PB audio
│   └── favicon*.png         # Theme-matched favicons, WCA logo, cover.png
├── src/
│   ├── animations/          # Framer Motion transition variants
│   ├── components/          # 3d, academy, admin, auth, layout (MobileRadialMenu, Navbar, Sidebar), multiplayer, sections, solver, ui
│   ├── context/             # AuthContext, SolverContext, ThemeContext
│   ├── data/                # Academy tracks (CFOP, Roux, ZZ)
│   ├── hooks/               # useCamera, useTimer, useSolvePlayback, useLearningProgress, useDebounce, usePrefersReducedMotion
│   ├── layouts/             # DashboardLayout
│   ├── lib/                 # TanStack Query client configuration
│   ├── pages/               # Landing, Onboarding, Dashboard, Scanner, Practice, Analytics, AiCoach, Multiplayer, Community, Profile, Settings, Admin, Legal
│   ├── services/            # coachingEngine, colorDetector, multiplayerSocket, opencvLoader
│   └── utils/               # api, cubeValidator, cubing, wcaFormat
├── *.json                   # Beginner, Simplified CFOP, CFOP Mastery, Roux, and ZZ method catalogs
├── vercel.json              # SPA rewrites, asset caching, and HTTP security headers
└── vite.config.ts           # Vite 8 build & gzip/brotli compression config
```

---

## 🔌 API & Real-Time Surface

| Base Path | Responsibility |
| :--- | :--- |
| `/api/auth` | Registration, HMAC OTP verification, login, password reset, Google/WCA OAuth callbacks, profile & account deletion |
| `/api/solves` | Practice timer solve persistence, session stats, penalties, and history |
| `/api/solver` | Kociemba optimal cube solving (`POST /solve`) and saved scan history |
| `/api/learning` | Academy lesson completion and algorithm mastery tracking |
| `/api/achievements` | Tiered milestone calculation, unlock state, and profile badges |
| `/api/community` | Posts, nested comments, likes, daily challenges, user search, and server-verified PB leaderboard |
| `/api/multiplayer` | Match history, Elo leaderboard, and anti-cheat match reporting |
| `/api/notifications` | In-app alerts and read-state management |
| `/api/settings` | User timer, inspection, and theme preferences |
| `/api/admin` | Role-restricted platform analytics, user moderation, report resolution, and audit logs |
| `Socket.IO` | Ranked queue, Ghost rooms, private lobbies, round sync, rematch flow, and live suspension kick |

---

## 💻 Local Development Setup

### Prerequisites
* **Node.js** `v18+` (`v20 LTS` recommended)
* **MongoDB** (Local instance or MongoDB Atlas cluster)
* Optional for full OAuth/Email testing: **Brevo API key**, **Google OAuth credentials**, and **WCA OAuth credentials**

### 1. Clone the Repository
```bash
git clone [https://github.com/antony-jacob817/Cubora.git](https://github.com/antony-jacob817/Cubora.git)
cd Cubora
```

### 2. Configure & Run the Backend
```bash
cd cubora-backend
npm install
```

Create `cubora-backend/.env` (never commit this file):
```env
# Local dev only (omit PORT in production on Render — it is injected automatically)
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/cubora
JWT_SECRET=replace_with_a_64_char_random_hex_secret
JWT_ACCESS_TOKEN_EXPIRES=7d

CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173

ADMIN_EMAILS=admin@example.com
ADMIN_ALERT_EMAIL=admin@example.com
ALLOW_FAST_DEV_SOLVES=true

# Brevo HTTPS Transactional Email API (optional in local dev — falls back to console)
BREVO_API_KEY=your_brevo_api_key
EMAIL_FROM_NAME=Cubora
EMAIL_FROM_ADDRESS=noreply@example.com

# Google OAuth 2.0
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback

# World Cube Association (WCA) OAuth
WCA_BASE_URL=[https://www.worldcubeassociation.org](https://www.worldcubeassociation.org)
WCA_CLIENT_ID=your_wca_client_id
WCA_CLIENT_SECRET=your_wca_client_secret
WCA_REDIRECT_URI=http://localhost:5000/api/auth/wca/callback
```

Start the API server:
```bash
npm run dev
```

### 3. Configure & Run the Frontend
Open a second terminal in the repository root:
```bash
npm install
```

Create `.env` in the repository root:
```env
VITE_API_URL=http://localhost:5000/api
```

Start the Vite dev server:
```bash
npm run dev
```

The app will be available at `http://localhost:5173`.

---

## ☁️ Production Deployment (Vercel + Render)

| Service | Live URL | Configuration |
| :--- | :--- | :--- |
| **Frontend (Vercel)** | `https://cubora-web.vercel.app` | Root `./`, Vite preset, `VITE_API_URL=https://cubora-api.onrender.com/api`, headers & SPA rewrites via `vercel.json` |
| **Backend (Render)** | `https://cubora-api.onrender.com` | Root `cubora-backend`, `npm install` / `npm start`, `NODE_ENV=production`, `ALLOW_FAST_DEV_SOLVES=false`, omit `PORT` |

1. **Backend Environment:** Configure MongoDB Atlas (`0.0.0.0/0` network access), a fresh 96-char hex `JWT_SECRET`, `ADMIN_EMAILS` / `ADMIN_ALERT_EMAIL`, Brevo API credentials, and Google/WCA OAuth keys.
2. **OAuth & CORS Sync:** Set `CLIENT_URL` and `FRONTEND_URL` on Render to `https://cubora-web.vercel.app`, and register `https://cubora-api.onrender.com/api/auth/google/callback` and `https://cubora-api.onrender.com/api/auth/wca/callback` in Google Cloud Console and your WCA OAuth application.
3. **Cold Starts:** Render's free Web Service sleeps after ~15 minutes of inactivity; the first request wakes it in ~30–50 seconds (`GET /api/health` confirms DB connectivity).

---

## 📄 License

This project is built and maintained by **Antony Jacob**. All rights reserved unless otherwise specified.