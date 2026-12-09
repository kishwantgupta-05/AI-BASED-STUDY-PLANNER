# StudyFlow — AI-Powered Study Planner (Full-Stack)

StudyFlow is an EdTech SaaS application built with a **React + Vite + TypeScript + Tailwind CSS** frontend and a production-oriented **Node.js + Express + TypeScript + Prisma + PostgreSQL + Clerk + Google Gemini AI** backend.

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod, Recharts, Clerk React SDK
- **Backend**: Express.js, TypeScript, Prisma ORM, PostgreSQL, Clerk (`@clerk/backend` + Svix webhooks), `@google/genai`, Zod, Helmet, CORS, `express-rate-limit`, Pino, `node-cron`, Resend, Swagger/OpenAPI
- **Testing**: Vitest, Supertest, Testing Library, `tsx` test runner

## Backend Architecture (`/server`)

- `server/config/` — Environment helpers, PostgreSQL Prisma lifecycle, Clerk client, Gemini client, OpenAPI spec
- `server/controllers/` — Thin HTTP controllers (`auth`, `dashboard`, `subject`, `exam`, `availability`, `session`, `planner`, `profile`, `settings`, `notification`)
- `server/services/` — Business logic, deterministic + Gemini AI scheduling, streak & progress computation, email delivery
- `server/routes/` — Versioned `/api/v1/*` Express routers + Svix Clerk webhook router
- `server/middleware/` — Clerk JWT verification, IDOR ownership guards, Zod validation, rate limiters, Pino logger, error handler
- `server/validators/` — Zod request schemas
- `server/jobs/` — Scheduled exam & study session reminder jobs
- `prisma/` — Relational schema (`schema.prisma`), PostgreSQL migration SQL (`prisma/migrations/`), and seed script (`prisma/seed.ts`)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and configure:
   - `DATABASE_URL` (PostgreSQL connection string)
   - `VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`
   - `GEMINI_API_KEY` (server-side only; optional — falls back cleanly to deterministic scheduling)
   - `RESEND_API_KEY` & `RESEND_FROM_EMAIL` (optional email delivery)
   - `CORS_ORIGINS` / `FRONTEND_URL` (for production CORS allowlist)
3. Run PostgreSQL migrations & optional seed data:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
4. Start the development server (port 3000):
   ```bash
   npm run dev
   ```
   - App & API: `http://localhost:3000`
   - Swagger UI: `http://localhost:3000/api/docs`
   - Health & Readiness: `http://localhost:3000/api/health`, `http://localhost:3000/api/ready`

## Testing & Verification

```bash
npm test
npx tsx --test server/middleware/auth.test.ts src/utils/plannerEngine.test.ts src/utils/clerkErrors.test.ts
npm run lint
npm run build
```

## Render Deployment

1. Provision a **Render Managed PostgreSQL** database and copy its `Internal Database URL` into `DATABASE_URL`.
2. Deploy the web service using `render.yaml` (or manually):
   - **Build Command**: `npm ci && npm run db:generate && npm run build && npm run db:migrate`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Set secrets in Render Environment Variables: `DATABASE_URL`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`, `VITE_CLERK_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `FRONTEND_URL`, `CORS_ORIGINS`, and optional `RESEND_API_KEY`.
4. Point your Clerk Webhook endpoint to `https://<your-render-domain>/api/webhooks/clerk` for `user.created`, `user.updated`, and `user.deleted`.
