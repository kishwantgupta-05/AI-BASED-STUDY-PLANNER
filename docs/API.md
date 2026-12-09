# StudyFlow REST API Documentation

Interactive Swagger UI is served at `/api/docs` and the machine-readable OpenAPI 3.0.3 JSON specification is served at `/api/docs.json`.

## Authentication

All `/api/v1/*` endpoints (except `/api/v1/contact`, `/api/health`, `/api/ready`, and `/api/webhooks/clerk`) require a valid Clerk session JWT in the `Authorization` header:

```http
Authorization: Bearer <clerk_session_token>
```

The backend verifies the JWT signature and claims via `@clerk/backend` (`verifyToken`), resolves or provisions the user's PostgreSQL record via `clerkUserId`, and enforces strict ownership on every resource.

## Standard Response Envelopes

### Success
```json
{
  "success": true,
  "message": "Subjects retrieved",
  "data": [...],
  "meta": {
    "total": 4,
    "page": 1,
    "limit": 50
  }
}
```

### Error
```json
{
  "success": false,
  "message": "Subject name must be at least 2 characters.",
  "error": "Subject name must be at least 2 characters.",
  "code": "VALIDATION_ERROR",
  "errors": [
    {
      "location": "body",
      "path": "name",
      "message": "Subject name must be at least 2 characters."
    }
  ]
}
```

## Endpoints Overview

### System & Webhooks
- `GET /api/health` — Liveness & service configuration status
- `GET /api/ready` — PostgreSQL readiness probe (`SELECT 1`)
- `POST /api/contact` / `POST /api/v1/contact` — Public contact submission (rate-limited, persisted to `ContactMessage`)
- `POST /api/webhooks/clerk` — Svix-verified Clerk webhook (`user.created`, `user.updated`, `user.deleted`)

### Auth (`/api/v1/auth`)
- `GET /api/v1/auth/me` — Get current Clerk identity + PostgreSQL user record
- `POST /api/v1/auth/sync` — Bootstrap/sync authenticated Clerk user into PostgreSQL
- `DELETE /api/v1/auth/account` — Delete account and all cascaded data

### Dashboard (`/api/v1/dashboard`)
- `GET /api/v1/dashboard/overview?weekOffset=0&timezone=America/New_York` — Combined stats, weekly chart, today schedule, upcoming exams, and streak
- `GET /api/v1/dashboard/stats` — KPI metrics (weekly planned/completed hours, completed sessions, active subjects, upcoming exams, streak)
- `GET /api/v1/dashboard/weekly-progress` — 7-day planned vs completed chart series
- `GET /api/v1/dashboard/today-schedule` — Today's study sessions in user's timezone
- `GET /api/v1/dashboard/upcoming-exams` — Upcoming exams sorted with countdowns
- `GET /api/v1/dashboard/recent-activity` — Recent session & plan activity feed
- `GET /api/v1/dashboard/streak` — Active and longest study streak metrics

### Subjects (`/api/v1/subjects`)
- `GET /api/v1/subjects?search=&difficulty=&page=1&limit=50&sortBy=createdAt&sortOrder=desc`
- `GET /api/v1/subjects/:id`
- `POST /api/v1/subjects`
- `PUT /api/v1/subjects/:id` / `PATCH /api/v1/subjects/:id`
- `PATCH /api/v1/subjects/:id/progress` (`{ "progress": 75 }`)
- `DELETE /api/v1/subjects/:id`

### Exams (`/api/v1/exams`)
- `GET /api/v1/exams?filter=upcoming&priority=HIGH&subjectId=&search=`
- `GET /api/v1/exams/upcoming`
- `GET /api/v1/exams/:id`
- `POST /api/v1/exams`
- `PUT /api/v1/exams/:id` / `PATCH /api/v1/exams/:id`
- `DELETE /api/v1/exams/:id`

### Availability (`/api/v1/availability`)
- `GET /api/v1/availability` — Weekly slots grouped by day + total weekly available hours
- `POST /api/v1/availability` — Add slot (validates 24h HH:MM, >= 30 mins, IANA timezone, overlap 409)
- `PUT /api/v1/availability/bulk` — Replace weekly slots atomically with overlap validation
- `PUT /api/v1/availability/:id` — Update single slot
- `DELETE /api/v1/availability/:id` — Delete slot

### Study Sessions (`/api/v1/sessions`)
- `GET /api/v1/sessions?status=&subjectId=&date=&from=&to=&page=1&limit=50`
- `GET /api/v1/sessions/history`
- `GET /api/v1/sessions/statistics`
- `GET /api/v1/sessions/:id`
- `POST /api/v1/sessions` — Create session (prevents overlapping sessions -> 409)
- `PUT /api/v1/sessions/:id` / `PATCH /api/v1/sessions/:id`
- `PATCH /api/v1/sessions/:id/status` — Validates state transitions; updates streak, subject syllabus progress, and creates milestone notifications on completion
- `DELETE /api/v1/sessions/:id`

### AI & Study Planner (`/api/v1/planner`, `/api/v1/ai`)
- `POST /api/v1/planner/generate` (rate-limited) — Runs Gemini AI + deterministic scheduling engine (strict availability, breaks, daily caps, locked session subtraction, revision priority, automatic deterministic fallback)
- `GET /api/v1/planner/weekly` — Latest weekly plan
- `GET /api/v1/planner/:id` — Plan detail + version history
- `PUT /api/v1/planner/:id` — Edit plan items (creates new snapshot version)
- `POST /api/v1/planner/:id/regenerate` (rate-limited) — Regenerate plan as next version
- `POST /api/v1/planner/:id/publish` — Publish plan into non-overlapping weekly study sessions
- `POST /api/v1/planner/:id/rollback` (`{ "version": 1 }`) — Roll back to a previous version snapshot
- `POST /api/v1/ai/generate-plan` (rate-limited) — Direct AI plan generation endpoint
- `GET /api/v1/ai/usage` — AI token usage & fallback audit history

### Profile, Settings & Notifications
- `GET /api/v1/profile`, `PUT /api/v1/profile`, `PATCH /api/v1/profile`
- `GET /api/v1/settings`, `PUT /api/v1/settings`, `PATCH /api/v1/settings` (includes `reminderPreferences`)
- `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`
- `PATCH /api/v1/notifications/:id/read`, `PATCH /api/v1/notifications/read-all`
- `DELETE /api/v1/notifications/:id`, `DELETE /api/v1/notifications`
