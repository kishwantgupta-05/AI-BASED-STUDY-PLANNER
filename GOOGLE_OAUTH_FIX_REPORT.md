# StudyFlow Google OAuth Fix Report & Setup Guide

## Code & Architecture Changes Implemented

### 1. Shared OAuth Helpers (`/src/utils/clerkOAuth.ts`)
- Added `getSafeRedirectTarget()` and `buildAbsoluteUrl()` to validate relative redirect destinations and prevent open redirects.
- Added `buildSSOCallbackUrl(redirectTarget, flow)` to construct explicit absolute `/sso-callback` URLs while preserving `redirect_url` and `intent`.
- Added `isEmbeddedIframe()`, `openGoogleOAuthPopup()`, `OAuthPopupClosedError`, and `raceWithPopupClosure()` so embedded iframe previews (where Google blocks top-frame navigation with `X-Frame-Options: DENY` / HTTP `403`) cleanly run Clerk's official popup OAuth flow (`popup` parameter on `signIn.sso` / `signUp.sso`), recover cleanly if the user closes the popup, and show an explicit "Open StudyFlow in a new browser tab" fallback if the browser blocks popups.

### 2. Expanded Clerk & Google OAuth Error Mapping (`/src/utils/clerkErrors.ts`)
- Added user-friendly error mappings for:
  - `oauth_access_denied`, `access_denied`, `oauth_cancelled`, `popup_blocked`
  - `oauth_token_exchange_error`, `oauth_fetch_user_error`, `oauth_callback_error`, `oauth_callback_failed`
  - `external_account_not_found`, `external_account_exists`, `identification_exists`
  - `form_identifier_exists__email_address`, `form_identifier_exists__username`
  - `protect_check_aborted`, `protect_check_execution_failed`, `protect_check_timed_out`, `protect_check_required`

### 3. Sign-In Google OAuth Fixes (`/src/pages/SignIn/SignInPage.tsx`)
- Preserves `redirect_url` through `signIn.sso(...)` and `/sso-callback`.
- Guards against premature clicks before `clerk.loaded` and duplicate submissions (`googleSubmitting` / `isBusy`).
- Uses standard full-page redirect on top-level windows and Clerk's official `popup` flow inside embedded iframes (`isEmbeddedIframe()`).
- Handles all post-popup outcomes cleanly:
  - `signIn.status === 'complete'` -> `signIn.finalize()` -> navigate to `redirectTarget`
  - `signIn.isTransferable` -> `signUp.create({ transfer: true })` -> finalize or transition to `/signup?sso_error=additional_info`
  - `signIn.status === 'needs_second_factor' | 'needs_client_trust'` -> transitions into `second_factor` verification UI
  - `signIn.existingSession` -> `clerk.setActive(...)`
  - `firstFactorVerification.status === 'failed'` -> extracts and renders Clerk error
- Handles `sso_error` query parameters cleanly and auto-opens `second_factor` verification when returning from `/sso-callback` with pending 2FA.
- Preserves existing Email + Password, Email Code fallback, Remember Email, and Forgot Password flows untouched.

### 4. Sign-Up Google OAuth & Missing Fields Fixes (`/src/pages/SignUp/SignUpPage.tsx`)
- Supports iframe popup flow + top-level redirect flow cleanly via `signUp.sso(...)`.
- Handles post-OAuth transfers (`signUp.isTransferable` -> `signIn.create({ transfer: true })` & finalize).
- Expands `step === 'missing_fields'` to support **all** Clerk required attributes returned after Google OAuth transfer:
  - `username`
  - `password` (with show/hide toggle)
  - `phone_number`
  - `email_address`
  - `first_name` / `last_name`
  - `legal_accepted`
- Pre-populates `pendingEmail` and names from `signUp` state and displays `sso_error` banners when returned from `/sso-callback`.

### 5. SSO Callback Hardening (`/src/pages/SSOCallback/SSOCallbackPage.tsx` & `/src/routes/AppRoutes.tsx`)
- Preserves `redirect_url` across `navigateToApp`, `navigateToSignIn`, and `navigateToSignUp`.
- Immediately handles `?error=access_denied` / provider `?error=...` query parameters instead of spinning infinitely.
- Redirects already-authenticated users immediately to `redirectTarget`.
- Inspects `signIn.firstFactorVerification` and `signUp.verifications.externalAccount` failures and includes a recovery timeout so `/sso-callback` never hangs on an infinite spinner.
- Explicitly maps `/sso-callback`, `/signin/sso-callback`, and `/signup/sso-callback` outside `GuestOnlyAuthOutlet` in `AppRoutes.tsx`.

### 6. Backend Auth & User Sync Hardening
- `/server/config/clerk.ts`: Updated `getAuthorizedParties()` to include `CORS_ORIGINS` alongside `FRONTEND_URL` and `APP_URL`.
- `/server/db/userSync.ts`: Preserves non-empty customized `fullName` values on repeat syncs while keeping `clerkUserId`-first resolution and rejecting conflicting emails (`409 EMAIL_IDENTITY_CONFLICT`) rather than auto-merging unlinked accounts.
- `/server/middleware/authenticate.ts` & `/server/services/auth.service.ts`: Added `{ refreshFromClerk: true }` for explicit `POST /api/v1/auth/sync` calls while retaining fast DB lookup on normal `/api/v1/*` API calls.

---

## Step-by-Step Clerk Dashboard & Google Cloud Setup Guide

### Part A — Clerk Dashboard Configuration (Application: `pretty-snail-4810.clerk.accounts.dev`)
1. Open your **Clerk Dashboard** and select the application whose publishable key starts with `pk_test_cHJldHR5LXNuYWlsLTQ4MTA...` (`pretty-snail-4810.clerk.accounts.dev`).
2. Go to **Configure -> SSO Connections (Social Connections) -> Google**:
   - Ensure **Enable for sign-up and sign-in** is toggled **ON**.
   - **Development instance (`pk_test_...`)**:
     - Clerk's shared Google OAuth developer credentials work out-of-the-box for quick testing, OR you can switch to **Use custom credentials** and supply your own Google Cloud Client ID & Secret.
     - Copy the exact **Authorized Redirect URI** displayed inside Clerk Dashboard under **Google -> Use custom credentials**.
       - When using Clerk's Development shared credentials, Clerk currently uses `https://clerk.shared.lcl.dev/v1/oauth_callback`.
       - When using custom credentials on your Clerk Frontend API / custom domain, Clerk displays its exact instance callback URI (e.g., `https://pretty-snail-4810.clerk.accounts.dev/v1/oauth_callback` for development custom credentials, or `https://clerk.<your-production-domain>/v1/oauth_callback` for production). **Always copy the exact URI shown in your Clerk Dashboard — never guess or use your React app URL as the Google Redirect URI.**
3. **Recommended for 1-Click Google Sign-Up (Optional Clerk Policy Setting)**:
   - Currently your Clerk instance has `username` (`required: true`) and `password` (`required: true`) enabled (`required_fields: ["email_address", "username", "password"]`).
   - With these required, first-time Google users are prompted on `/signup?sso_error=additional_info` to choose a username and password before entering `/dashboard` (which StudyFlow now supports cleanly).
   - If you want **instant 1-click Google sign-up with no extra form**, open Clerk Dashboard -> **Configure -> User & Authentication -> Email, Phone, Username / Password** and make **Username** optional (or disable it) and allow **Password** to be optional at sign-up for SSO users.
4. **Authorized Origins / Redirect URLs in Clerk**:
   - In Clerk Dashboard -> **Paths / Domains**, confirm your application URLs are allowed:
     - Development App URL: `https://ais-dev-nqiqjulgg2oqisp7aoztk7-973197390889.asia-northeast1.run.app`
     - Shared App URL: `https://ais-pre-nqiqjulgg2oqisp7aoztk7-973197390889.asia-northeast1.run.app`
     - Local Dev URL: `http://localhost:3000`
   - Ensure **Account Linking / Transfer** is enabled as expected so returning Google users sign in cleanly and new Google users can transfer smoothly.

### Part B — Google Cloud OAuth Console Setup (Required for Custom Credentials / Production)
1. Open **Google Cloud Console -> APIs & Services -> OAuth consent screen**:
   - Choose **External** user type (or Internal for Google Workspace-only).
   - Set **App name** (`StudyFlow`), **User support email**, and **Developer contact information**.
   - Under **Scopes**, include standard non-sensitive OpenID scopes: `openid`, `email`, `profile` (`userinfo.email`, `userinfo.profile`).
   - Add test users while the consent screen is in **Testing** status, or click **Publish App** when ready for public Google accounts.
2. Open **APIs & Services -> Credentials -> Create Credentials -> OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**: add your Clerk Frontend API / Account Portal domain if prompted by Google Cloud, and/or Clerk's specified origins.
   - **Authorized redirect URIs**: paste the **exact Authorized Redirect URI copied from Clerk Dashboard** (never `http://localhost:3000/sso-callback` or the frontend app URL directly, because Google sends the authorization `code` directly to Clerk's `/v1/oauth_callback` endpoint).
3. Copy the **Client ID** and **Client Secret** from Google Cloud and paste them into **Clerk Dashboard -> SSO Connections -> Google -> Custom credentials**.
   - **Never** add the Google Client Secret to `.env` frontend variables or React code (`VITE_*`). Clerk securely stores the Google Client Secret server-side.

### Part C — StudyFlow Environment Variables (Server & Preview Secrets)
Set these in your deployment / Studio Secrets (all Clerk keys must belong to the same Clerk application):
- `VITE_CLERK_PUBLISHABLE_KEY`: `pk_test_...` (or `pk_live_...` in production)
- `CLERK_SECRET_KEY`: `sk_test_...` (or `sk_live_...` in production — server-side only)
- `CLERK_WEBHOOK_SECRET`: `whsec_...` (from Clerk Dashboard -> Webhooks pointing to `<APP_URL>/api/webhooks/clerk`)
- `DATABASE_URL`: PostgreSQL connection string (`postgresql://...`)
- `APP_URL`: `https://ais-dev-nqiqjulgg2oqisp7aoztk7-973197390889.asia-northeast1.run.app`
- `CORS_ORIGINS`: comma-separated allowed origins (e.g., `https://ais-dev-nqiqjulgg2oqisp7aoztk7-973197390889.asia-northeast1.run.app,https://ais-pre-nqiqjulgg2oqisp7aoztk7-973197390889.asia-northeast1.run.app`)
