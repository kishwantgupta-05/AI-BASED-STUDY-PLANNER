# StudyFlow Google OAuth Test Report

## Summary of Executed Checks

| Check | Scope & Mode | Result | Evidence |
| --- | --- | --- | --- |
| TypeScript Type Check (`npm run lint` / `tsc --noEmit`) | Entire frontend + backend TypeScript codebase | **PASSED** | Exit code `0`, zero TypeScript errors |
| Production Bundle (`npm run build`) | Prisma generate + Vite production build | **PASSED** | Exit code `0`, `compile_applet` succeeded |
| Vitest Suite (`npm test`) | 5 test files, 33 tests (frontend React + OAuth flows + backend API/sync with mocked DB & Clerk SDK) | **PASSED (33/33)** | `src/tests/oauth.test.tsx` (6), `src/tests/app.test.tsx` (9), `server/tests/auth.api.test.ts` (8), `server/tests/crud.api.test.ts` (6), `server/tests/planner.engine.test.ts` (4) |
| Node Test Runner (`npx tsx --test ...`) | 12 unit tests (`clerkErrors`, `clerkOAuth`, `plannerEngine`, `auth.test.ts`) | **PASSED (12/12)** | Exit code `0`, all 12 subtests passed |
| Live Playwright — Top-Level `/signin?redirect_url=%2Fai-planner` | Real running app on `http://localhost:3000` + Live Clerk FAPI (`pretty-snail-4810.clerk.accounts.dev`) | **PASSED** | `POST /v1/client/sign_ins` sent `redirect_url=http://localhost:3000/sso-callback?redirect_url=%2Fai-planner&intent=signIn`, `action_complete_redirect_url=http://localhost:3000/ai-planner`, and navigated cleanly to `https://accounts.google.com/...` |
| Live Playwright — Top-Level `/signup` | Real running app + Live Clerk FAPI | **PASSED** | `POST /v1/client/sign_ups` succeeded (`200`) and navigated cleanly to `https://accounts.google.com/...` |
| Live Playwright — Embedded Iframe `/signin` Popup Flow | `<iframe src="http://localhost:3000/signin">` + Live Clerk FAPI | **PASSED** | Opening Google OAuth inside an iframe opened a top-level popup window to `https://accounts.google.com/...` instead of hitting Google's `403 X-Frame-Options: DENY` inside the iframe; zero page errors |
| Live Playwright — Popup Closure Cancellation | Closed Google OAuth popup manually mid-flow | **PASSED** | App detected `popup.closed`, exited busy state, and rendered alert: `"The Google Sign-In window was closed before authentication completed. Please try again."` |
| Live Playwright — `/sso-callback?error=access_denied` | Real `/sso-callback` route cancellation handling | **PASSED** | Redirected cleanly to `/signin?sso_error=access_denied` with alert banner instead of hanging on spinner |
| Live Playwright — Email/Password Validation Regression | `/signin` email validation & form behavior | **PASSED** | Invalid email validation and existing form UI behaved normally |

---

## Checks Requiring External Human Credentials / Runtime Secrets (Not Executed in Sandbox)

The following live external end-to-end checks cannot be executed autonomously in this container because they require interactive human Google account credentials and backend secrets (`CLERK_SECRET_KEY`, `DATABASE_URL`, `CLERK_WEBHOOK_SECRET` are currently unset in the sandbox environment):

1. **Interactive Google Account Consent & Login Completion**
   - Selecting a real personal Google account on `accounts.google.com`, clicking **Continue / Allow**, returning through `https://clerk.shared.lcl.dev/v1/oauth_callback` -> `/sso-callback` (or `popup-callback`), and verifying an active live Clerk session token in `/dashboard`.
2. **Live PostgreSQL User Sync After Real Google Login**
   - Verifying `GET /api/v1/auth/me` and `POST /api/v1/auth/sync` create and persist the `User`, `UserSettings`, and `ReminderPreference` rows in a live PostgreSQL database (`DATABASE_URL` + `CLERK_SECRET_KEY` required) and survive hard page reload.
3. **Production Custom Domain Google OAuth Verification**
   - Configuring custom Google Cloud OAuth Client ID + Secret in Clerk Dashboard under Production (`pk_live_...` / `sk_live_...`) and testing on the production domain.

---

## Verification Checklist for Manual Final Sign-Off (Once Secrets & Google Account Are Used)
1. Click **Continue with Google** on `/signin` and complete Google login -> confirm redirect to `/dashboard` (or `/ai-planner` if came from `/signin?redirect_url=%2Fai-planner`).
2. Reload `/dashboard` -> confirm session persists and user data loads from `/api/v1/dashboard/overview`.
3. Click **Continue with Google** on `/signup` with a brand-new Google email -> confirm account creation succeeds (if Clerk still requires `username`/`password`, complete the prompt and confirm `/dashboard` opens).
4. Click **Sign Out** and sign back in with the same Google account -> confirm existing StudyFlow subjects/exams/sessions remain intact without duplicate `User` rows.
5. Verify Email + Password sign-up, login, and Forgot Password flows still operate normally.
