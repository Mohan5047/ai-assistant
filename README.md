# Personal AI Life Assistant — Complete Production System (Parts 1, 2 & 3)

A production-oriented, full-stack Personal AI Life Assistant built as a unified TypeScript monorepo using npm workspaces. It enables users to organize tasks, manage calendar events, receive timely push and email reminders, plan their daily schedule, and interact with a tool-calling AI assistant through modern Web and Mobile clients.

---

## 1. System Architecture

```mermaid
flowchart TD
    subgraph Clients["Client Layer"]
        Web["Web Client (React 19, TypeScript, Vite, Tailwind/CSS Variables)"]
        Mobile["Mobile Client (React Native 0.76, Expo SDK 52, Expo Router)"]
    end

    subgraph Backend["API & Orchestration Layer (Node.js & Express)"]
        API["Express API Server (Port 3000)"]
        AuthMid["Auth Middleware (JWT Cookie / Bearer Token)"]
        ZodVal["Zod Request Validation"]
        
        subgraph Services["Core Domain Services"]
            AuthSvc["Auth & GDPR Service (BCrypt, SHA-256 Reset Tokens)"]
            EventSvc["Event Service (Local & Google Cal Events)"]
            TaskSvc["Task Service (Priority, Deadlines, Statuses)"]
            DashSvc["Dashboard Aggregator (Stats, Briefings)"]
            AISvc["AI Orchestrator (Function Calling, Daily Planner, Destructive Guards)"]
            SyncSvc["Google Calendar Sync Engine (AES-256-GCM Tokens)"]
            NotifSvc["Notification Service (Push Devices & Quiet Hours)"]
        end
    end

    subgraph Workers["Asynchronous Worker Layer (BullMQ & Redis)"]
        Worker["Standalone Background Worker Process"]
        ReminderQ["BullMQ Reminder Queue"]
        SyncQ["BullMQ Calendar Sync Queue"]
        PushSvc["Expo Push Notification Service"]
        EmailSvc["SMTP / Nodemailer Email Service"]
    end

    subgraph Storage["Persistence & External Services"]
        PG[("Cloud PostgreSQL (Prisma ORM)")]
        Redis[("Redis 7 (Queue & Cache)")]
        GoogleAPI["Google Calendar API (OAuth 2.0 / Incremental Sync)"]
        LLM["Large Language Model API (Tool Calling / Function Exec)"]
        ExpoPush["Expo Push Server API"]
    end

    Web -->|HTTP / REST + Cookie| API
    Mobile -->|HTTP / REST + Bearer Token| API

    API --> AuthMid
    AuthMid --> ZodVal
    ZodVal --> Services

    Services -->|Prisma Client| PG
    Services -->|Queue Jobs| Redis
    Services -->|Tool Calls| LLM
    Services -->|OAuth / Sync| GoogleAPI

    Redis --> ReminderQ
    Redis --> SyncQ
    ReminderQ --> Worker
    SyncQ --> Worker

    Worker -->|Fetch Due Reminders| PG
    Worker -->|Dispatch Push| PushSvc
    Worker -->|Dispatch Email| EmailSvc
    PushSvc -->|HTTP API| ExpoPush
```

---

## 2. Monorepo Structure

```
personal-ai-assistant/
├── apps/
│   ├── api/                       # Express REST API, Prisma schema, background worker
│   │   ├── prisma/
│   │   │   ├── schema.prisma      # Models: User, Event, Task, Reminder, AuditEvent, FocusSession, Habit, HabitLog, Note, Goal, GoalMilestone, CalendarConnection, AiThread, Device, PasswordResetToken
│   │   │   └── migrations/        # Immutable SQL migrations
│   │   ├── src/
│   │   │   ├── config/            # Environment validation (Zod) & Prisma singleton
│   │   │   ├── controllers/       # HTTP controllers (auth, events, tasks, focus, habits, notes, goals, dashboard, ai, calendar, notifications)
│   │   │   ├── middleware/        # Authentication, Zod validation, error handler, rate limit
│   │   │   ├── routes/            # REST route definitions
│   │   │   ├── services/          # Core business logic:
│   │   │   │   ├── ai/            # Tool calling orchestrator, relative date parser, planner
│   │   │   │   ├── calendar/      # Google Calendar sync engine with AES-256 token encryption
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── event.service.ts
│   │   │   │   ├── task.service.ts
│   │   │   │   ├── focus.service.ts
│   │   │   │   ├── habit.service.ts
│   │   │   │   ├── note.service.ts
│   │   │   │   ├── goal.service.ts
│   │   │   │   ├── notification.service.ts
│   │   │   │   └── dashboard.service.ts
│   │   │   ├── jobs/              # BullMQ queue definitions, push service, email service
│   │   │   ├── utils/             # AES-256 encryption, logger, JWT, async wrapper
│   │   │   ├── tests/             # 15 API test files (88 unit & integration tests via Vitest + Supertest)
│   │   │   ├── app.ts             # Express app setup & middleware pipeline
│   │   │   ├── server.ts          # Main HTTP server entrypoint
│   │   │   └── worker.ts          # Standalone BullMQ worker entrypoint
│   │   ├── Dockerfile             # Multi-stage production Docker build
│   │   └── package.json
│   ├── web/                       # Web Client (React 19, TypeScript, Vite)
│   │   ├── src/
│   │   │   ├── components/        # Component UI library (Button, Card, Input, Modal, Badge, etc.)
│   │   │   ├── context/           # AuthContext & ThemeContext
│   │   │   ├── lib/               # Typed API client & date formatting helpers
│   │   │   ├── pages/             # Dashboard, Calendar, Tasks, Habits, Notes, Goals, Focus, Notifications, AiChat, Settings, Login, Register
│   │   │   ├── tests/             # 3 Web test files (14 UI component, API client & date utility tests)
│   │   │   ├── App.tsx            # Protected client-side routing
│   │   │   └── main.tsx           # Web entrypoint
│   │   ├── nginx.conf             # Nginx configuration for production SPA routing
│   │   ├── Dockerfile             # Multi-stage build + Nginx runner
│   │   └── package.json
│   └── mobile/                    # Mobile Client (React Native 0.76, Expo SDK 52)
│       ├── app/                   # Expo Router screens:
│       │   ├── _layout.tsx        # Root navigation stack & providers
│       │   ├── index.tsx          # Authentication router
│       │   ├── welcome.tsx        # Onboarding hero screen
│       │   ├── login.tsx          # Email/Password + Google login
│       │   ├── register.tsx       # Registration with timezone detection
│       │   ├── forgot-password.tsx# Password reset request
│       │   ├── google-signin.tsx  # Google OAuth token exchange
│       │   ├── (tabs)/            # Tab Navigation:
│       │   │   ├── dashboard.tsx  # Personalized greeting, metrics, today's schedule, AI briefing
│       │   │   ├── calendar.tsx   # Agenda view, day navigation, Google badges
│       │   │   ├── tasks.tsx      # Task list, status filters, priority badges, completion toggle
│       │   │   ├── ai.tsx         # AI chat, prompt suggestion chips, tool execution feedback
│       │   │   └── settings.tsx   # Settings hub, profile, appearance, integrations
│       │   ├── event/             # Event creation & detail views
│       │   ├── task/              # Task creation & detail views
│       │   ├── daily-plan.tsx     # AI daily planning timeline
│       │   ├── focus.tsx          # Pomodoro / Deep Work timer, streaks & productivity charts
│       │   ├── notifications.tsx  # Push notifications, quiet hours across midnight, test push
│       │   ├── profile.tsx        # Profile edit, GDPR JSON export, account deletion modal
│       │   └── calendar-status.tsx# Google Calendar sync status & manual trigger
│       ├── src/
│       │   ├── components/ui/     # Native UI Kit: Button, Input, Card, Badge, Header, EmptyState
│       │   ├── context/           # ThemeContext (Light/Dark) & AuthContext (SecureStore token)
│       │   ├── lib/               # Typed MobileApiClient & Expo Notifications helper
│       │   └── tests/             # 2 Mobile test files (8 SecureStore, Push, API client & contract tests)
│       ├── eas.json               # EAS Build configuration (development, preview, production)
│       └── package.json
├── .github/
│   └── workflows/
│       └── ci.yml                 # GitHub Actions CI pipeline (typecheck, build, test, Docker build)
├── packages/
│   └── shared/                    # Shared contracts, Zod schemas, TypeScript types, constants
│       ├── src/
│       │   ├── schemas/           # Zod validation schemas
│       │   ├── types/             # Domain TypeScript interfaces and enums
│       │   └── constants.ts       # Shared constants
│       └── package.json
├── docker-compose.yml             # Orchestration for Postgres, Redis, API, Worker, and Web
├── package.json                   # Root workspace scripts
└── tsconfig.base.json             # Base strict TypeScript config
```

---

## 3. Prerequisites

- **Node.js**: `>= 20.0.0`
- **npm**: `>= 10.0.0`
- **PostgreSQL**: Cloud instance (Neon, Supabase, Railway) or local Docker container
- **Redis**: `>= 6.0.0` (for BullMQ queue and reminder processing)
- **Expo Go App** (optional): For previewing on physical iOS / Android devices

---

## 4. Environment Configuration

### Backend (`apps/api/.env`)
Create `apps/api/.env` with the following variables:
```env
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://user:password@localhost:5432/assistant_db?schema=public
REDIS_HOST=localhost
REDIS_PORT=6379
JWT_SECRET=super-secret-jwt-key-min-32-chars-long
JWT_EXPIRES_IN=7d
TOKEN_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
CORS_ORIGIN=http://localhost:5173,http://localhost
APP_URL=http://localhost:5173

# Optional: AI Provider Key (OpenAI or compatible)
OPENAI_API_KEY=your-api-key

# Optional: Google Calendar OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/api/calendar/google/callback

# Optional: SMTP Server for Email Reminders
SMTP_HOST=smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USER=your-user
SMTP_PASS=your-pass
SMTP_FROM="Personal Assistant" <reminders@example.com>
```

### Web (`apps/web/.env`)
```env
VITE_API_URL=http://localhost:3000/api
```

### Mobile (`apps/mobile/.env`)
```env
# For local Android emulator use http://10.0.2.2:3000/api
# For iOS simulator or LAN device use your machine IP: http://192.168.x.x:3000/api
EXPO_PUBLIC_API_URL=http://localhost:3000/api
```

---

## 5. Development & Running

### 1. Install Dependencies & Build Shared Package
```bash
npm install
npm run build:shared
```

### 2. Database Migrations
```bash
npm run db:generate
npm run db:migrate
```

### 3. Start Development Servers
You can run services independently in separate terminals:
```bash
# Terminal 1: Backend API Server
npm run dev:api

# Terminal 2: Standalone BullMQ Worker Process
npm run dev:worker

# Terminal 3: Web Application (Vite)
npm run dev:web

# Terminal 4: Mobile Application (Expo)
npm run dev:mobile
```

---

## 6. Testing & Quality Verification

The repository includes 20 automated test files (110 total tests) across `apps/api`, `apps/web`, and `apps/mobile` verifying auth, security audit logs, events, tasks, habits, notes, goals, focus analytics, AI tool calling, daily planning, Google Calendar encryption, reminder snooze/dismiss/idempotency, device registration, quiet hours, GDPR export, cascading account deletion, Web UI components, API clients, and shared Zod contracts (using mocked DB/HTTP providers in automated suites):

```bash
# Run all test suites across API, Web, and Mobile (20 test files, 110 tests)
npm test

# Or run per-workspace test suites
npm run test:api
npm run test:web
npm run test:mobile

# Run strict TypeScript typecheck across all 3 workspaces (api, web, mobile)
npm run typecheck

# Build all production bundles (shared, api, web)
npm run build
```

All pushes and pull requests targeting `main` automatically run `.github/workflows/ci.yml` to verify dependencies, Prisma generation, strict typechecks, production builds, automated tests, and Docker image builds.

---

## 7. Production Deployment

### Option A: Docker Compose (All Services)
To build and launch the complete stack (PostgreSQL, Redis, API, Standalone Worker, and Nginx-served Web frontend):
```bash
docker compose up --build -d
```
- Web Application: `http://localhost`
- API & Health Check: `http://localhost:3000/api/health/ready`

### Option B: Mobile EAS Builds
To build native binaries for iOS and Android via Expo Application Services:
```bash
cd apps/mobile
npx eas-cli build --profile preview --platform all
```

---

## 8. REST API Endpoint Reference

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/health` | Service liveness health check | No |
| `GET` | `/api/health/ready` | Readiness check (DB & Redis ping) | No |
| `POST` | `/api/auth/register` | Register user account | No |
| `POST` | `/api/auth/login` | Authenticate user (Cookie or Bearer token) | No |
| `POST` | `/api/auth/google` | Sign in with Google ID token | No |
| `POST` | `/api/auth/forgot-password` | Request password reset token | No |
| `POST` | `/api/auth/reset-password` | Set new password with reset token | No |
| `GET` | `/api/auth/me` | Fetch authenticated user profile | Yes |
| `PATCH` | `/api/auth/profile` | Update profile (name, timezone, language) | Yes |
| `GET` | `/api/auth/export-data` | Full GDPR JSON data archive (events, tasks, reminders, habits, notes, goals, focus) | Yes |
| `GET` | `/api/auth/audit-logs` | Recent security audit trail for the authenticated user | Yes |
| `DELETE` | `/api/auth/account` | Permanent account deletion with password | Yes |
| `POST` | `/api/auth/logout` | Clear session / invalidate token | Yes |
| `GET` | `/api/dashboard/summary` | Aggregated metrics, today's schedule, AI briefing | Yes |
| `GET` | `/api/events` | List events with filtering & pagination | Yes |
| `POST` | `/api/events` | Create new event (supports `DAILY`/`WEEKLY`/`MONTHLY` recurrence) | Yes |
| `GET` | `/api/events/:id` | Get event details | Yes |
| `PATCH` | `/api/events/:id` | Update event | Yes |
| `DELETE` | `/api/events/:id` | Delete event (`?scope=series` deletes full recurring series) | Yes |
| `GET` | `/api/tasks` | List tasks with status/priority filtering | Yes |
| `POST` | `/api/tasks` | Create new task (supports auto-rollover recurrence on completion) | Yes |
| `GET` | `/api/tasks/:id` | Get task details | Yes |
| `PATCH` | `/api/tasks/:id` | Update task | Yes |
| `POST` | `/api/tasks/:id/complete`| Toggle / mark task completed | Yes |
| `DELETE` | `/api/tasks/:id` | Delete task | Yes |
| `POST` | `/api/ai/chat` | Natural language chat with tool execution | Yes |
| `GET` | `/api/ai/daily-plan` | AI-generated daily schedule plan | Yes |
| `GET` | `/api/calendar/google/auth-url` | Generate Google OAuth authorization URL | Yes |
| `GET` | `/api/calendar/google/status` | Connection status and sync timestamps | Yes |
| `POST` | `/api/calendar/sync` | Trigger two-way Google Calendar synchronization | Yes |
| `POST` | `/api/calendar/google/disconnect` | Disconnect Google Calendar integration | Yes |
| `GET` | `/api/notifications/devices` | List registered mobile push devices for the user | Yes |
| `POST` | `/api/notifications/devices` | Register mobile push token (`expo-notifications`) | Yes |
| `DELETE` | `/api/notifications/devices/:token` | Unregister mobile device token | Yes |
| `GET` | `/api/notifications/preferences` | Get push/email and quiet hours preferences | Yes |
| `PUT` | `/api/notifications/preferences` | Update push/email and quiet hours preferences | Yes |
| `POST` | `/api/notifications/test-push` | Send diagnostic test push notification | Yes |
| `GET` | `/api/notifications/reminders` | List reminders filtered by delivery status (`PENDING`, `SENT`, `FAILED`, `CANCELLED`) | Yes |
| `POST` | `/api/notifications/reminders` | Schedule a custom event or task reminder | Yes |
| `POST` | `/api/notifications/reminders/:id/snooze` | Snooze a reminder by relative minutes or target timestamp | Yes |
| `POST` | `/api/notifications/reminders/:id/dismiss` | Dismiss / cancel a pending reminder | Yes |
| `DELETE` | `/api/notifications/reminders/:id` | Permanently delete a reminder | Yes |
| `GET` | `/api/focus/active` | Fetch currently running focus timer session | Yes |
| `GET` | `/api/focus/sessions` | List paginated focus session history | Yes |
| `POST` | `/api/focus/sessions` | Start a new Pomodoro / Deep Work focus session | Yes |
| `POST` | `/api/focus/sessions/:id/complete` | Complete or stop a focus session early | Yes |
| `DELETE` | `/api/focus/sessions/:id` | Delete a focus session record | Yes |
| `GET` | `/api/focus/analytics` | Retrieve streaks, completion rate, and daily focus breakdown | Yes |
| `GET` | `/api/habits` | List active habits with streaks and 7-day history | Yes |
| `POST` | `/api/habits` | Create a daily or weekly habit | Yes |
| `PATCH` | `/api/habits/:id` | Update or archive a habit | Yes |
| `DELETE` | `/api/habits/:id` | Delete a habit and its logs | Yes |
| `POST` | `/api/habits/:id/check-in` | Check in a habit for today or a specific date | Yes |
| `DELETE` | `/api/habits/:id/check-in` | Undo a habit check-in | Yes |
| `GET` | `/api/notes` | List pinned/categorized notes and journal entries | Yes |
| `POST` | `/api/notes` | Create a quick note or journal entry | Yes |
| `PATCH` | `/api/notes/:id` | Update, pin, or tag a note | Yes |
| `DELETE` | `/api/notes/:id` | Delete a note | Yes |
| `POST` | `/api/notes/:id/extract-tasks` | Extract checklist/TODO lines into real user tasks | Yes |
| `GET` | `/api/goals` | List goals with milestone progress percentages | Yes |
| `POST` | `/api/goals` | Create a goal with optional initial milestones | Yes |
| `PATCH` | `/api/goals/:id` | Update goal details or status | Yes |
| `DELETE` | `/api/goals/:id` | Delete a goal and its milestones | Yes |
| `POST` | `/api/goals/:id/milestones` | Add a milestone to a goal | Yes |
| `PATCH` | `/api/goals/:id/milestones/:milestoneId` | Toggle completion or update a milestone | Yes |
| `DELETE` | `/api/goals/:id/milestones/:milestoneId` | Delete a milestone | Yes |
