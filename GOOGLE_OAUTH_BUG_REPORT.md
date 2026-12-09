# StudyFlow Google OAuth Bug Report

## Environment Investigated
- **Frontend SDK**: `@clerk/react@^6.20.1` (Clerk JS runtime `6.50.1`)
- **Backend SDK**: `@clerk/backend@^3.37.0` + Express + Prisma ORM
- **Configured Clerk Publishable Key**: `pk_test_cHJldHR5LXNuYWlsLTQ4MTAuY2xlcmsuYWNjb3VudHMuZGV2JA`
- **Clerk Frontend API Host**: `https://pretty-snail-4810.clerk.accounts.dev`
- **Clerk Account Portal Host**: `https://pretty-snail-4810.accounts.dev`
- **Runtime Container State (`/api/health`)**:
  - `clerkFrontendConfigured`: `true`
  - `clerkSecretConfigured`: `false` (`CLERK_SECRET_KEY` not injected in container env)
  - `databaseConfigured`: `false` (`DATABASE_URL` not injected in container env)
  - `webhookConfigured`: `false` (`CLERK_WEBHOOK_SECRET` not injected in container env)

---

## Evidenced Root Causes Found

### 1. Embedded Iframe Preview Blocked by Google (`403` / `X-Frame-Options: DENY`)
- **Evidence**: Running StudyFlow inside an `<iframe>` (such as the AI Studio preview iframe) and clicking **Continue with Google** on `/signin` or `/signup` previously called `signIn.sso(...)` / `signUp.sso(...)` **without** a `popup` window.
- Clerk's `SignInFuture.sso()` / `SignUpFuture.sso()` defaulted to `clerk.__internal_windowNavigate(externalVerificationRedirectURL)`, navigating the iframe itself to `https://accounts.google.com/o/oauth2/auth?...`.
- Live Playwright inspection inside an iframe captured:
  - `https://accounts.google.com/o/oauth2/auth` -> `302` (`X-Frame-Options: DENY`)
  - `https://accounts.google.com/v3/signin/identifier` -> **`403`** (`403. That's an error. We're sorry, but you do not have access to this page.`)
- Furthermore, simply falling back blindly to iframe redirect fails whenever Google rejects embedded frames.

### 2. Sign-Up `missing_fields` Incomplete for Clerk's Required `username` and `password`
- **Evidence**: Live inspection of `https://pretty-snail-4810.clerk.accounts.dev/v1/environment` and `POST /v1/client/sign_ups` returned:
  ```json
  {
    "status": "missing_requirements",
    "required_fields": ["email_address", "username", "password"],
    "optional_fields": ["oauth_google", "first_name", "last_name"],
    "missing_fields": ["email_address", "username", "password", "protect_check"]
  }
  ```
- When a new user registers with Google (either directly from `/signup` or transferred from `/signin`), Google supplies `email_address`, `first_name`, and `last_name`, leaving `username` and `password` in `signUp.missingFields`.
- `src/pages/SignUp/SignUpPage.tsx` previously ONLY rendered inputs for `username` and `phone_number` in `step === 'missing_fields'` and completely omitted `password`, `email_address`, `first_name`, `last_name`, and `legal_accepted`. Submitting `signUp.update({ username })` without `password` left `signUp.status` stuck in `'missing_requirements'` and failed to complete account creation.

### 3. `SSOCallbackPage` Infinite Spinner on OAuth Cancellation / Failure & Lost `redirect_url`
- **Evidence**: Inspection of `@clerk/react/dist/index.mjs` (`HandleSSOCallback`) showed:
  - `<HandleSSOCallback />` does NOT handle `?error=access_denied`, `signIn.firstFactorVerification.status === 'failed'`, `signUp.verifications.externalAccount.status === 'failed'`, direct/reloaded visits when already signed in, or expired/stalled callback states. Users hitting those states remained stuck indefinitely on the `"Completing Google Sign-In"` spinner.
  - `SSOCallbackPage.tsx` hardcoded `decorateUrl('/dashboard')`, discarding intended destinations such as `/signin?redirect_url=%2Fai-planner`.
  - `/signin/sso-callback` and `/signup/sso-callback` were routed to `<SignInPage />` / `<SignUpPage />` (`/*`) rather than `<SSOCallbackPage />`.
  - When `/sso-callback` redirected back to `/signin?sso_error=verification_needed` during 2FA/client-trust, `SignInPage` did not inspect `signIn.status` to open the `second_factor` verification UI.

### 4. Popup Flow Completion & Cancellation Gaps in `@clerk/clerk-js` v6
- **Evidence**: Inspection of `https://pretty-snail-4810.clerk.accounts.dev/npm/@clerk/clerk-js@6/dist/clerk.browser.js` (`SignInFuture.sso`, `SignUpFuture.sso`, `nH`, `nQ`) showed:
  - When `popup` is passed to `sso()`, Clerk redirects Google through `https://pretty-snail-4810.accounts.dev/popup-callback` (`HTTP 200`), posts back to the opener, and calls `reload()` — it does **not** automatically invoke `finalize()`, `transfer`, or `navigate()`. The caller must inspect `signIn.status` / `signUp.status` / `isTransferable` / `existingSession` after `sso({ popup })` resolves.
  - Clerk's `nQ()` promise does not monitor `popup.closed`; closing the Google popup manually left the button spinning indefinitely unless tracked by the caller.

### 5. Incomplete OAuth Error Mappings & Backend Multi-Origin `authorizedParties`
- `src/utils/clerkErrors.ts` lacked explicit user-facing messages for `oauth_access_denied`, `access_denied`, `popup_blocked`, `oauth_cancelled`, `oauth_token_exchange_error`, `oauth_fetch_user_error`, `oauth_callback_error`, `external_account_not_found`, `external_account_exists`, and `protect_check_*`.
- `server/config/clerk.ts` (`getAuthorizedParties()`) only checked `FRONTEND_URL` and `APP_URL`, omitting `CORS_ORIGINS` (which can include both development and shared preview origins).
- `server/services/auth.service.ts` (`POST /api/v1/auth/sync`) returned cached DB rows early without refreshing fresh Google/Clerk profile attributes on explicit sync calls.

### 6. External Environment / Dashboard Configuration Blockers Identified
- **Clerk Dashboard**: `username` and `password` are currently marked required on `pretty-snail-4810.clerk.accounts.dev`, which forces an extra "Complete Account Details" step for new Google sign-ups instead of 1-click sign-up unless made optional in Clerk Dashboard.
- **Google Cloud Custom Credentials**: Currently Clerk Development uses Clerk's shared Google OAuth client (`client_id=787459168867-0v2orf3qo56uocsi84iroseoahhuovdm.apps.googleusercontent.com`, `redirect_uri=https://clerk.shared.lcl.dev/v1/oauth_callback`). For **Production** (`pk_live_...`), Clerk requires dedicated Google Cloud OAuth credentials.
- **Backend Secrets Missing in Runtime Sandbox**: `CLERK_SECRET_KEY`, `DATABASE_URL`, and `CLERK_WEBHOOK_SECRET` are unset in this runtime environment, preventing live PostgreSQL persistence until configured.
