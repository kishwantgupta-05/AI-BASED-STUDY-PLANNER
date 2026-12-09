# StudyFlow Authentication Bug Report

## Summary
An end-to-end diagnostic inspection was performed across the StudyFlow React frontend (`@clerk/react`), Vite routing, Clerk runtime environment (`pretty-snail-4810.clerk.accounts.dev`), Express server (`server.ts`), database layer, and dependency graph to diagnose why previously registered Gmail users could not reliably sign back in and why demo user details (`Aarav Sharma`) surfaced unexpectedly.

---

## Confirmed Root Causes

### 1. Insecure Demo Auth Fallback Showing `Aarav Sharma`
- **Where:** `src/context/AuthContext.tsx`, `src/pages/SignIn/SignInPage.tsx`, `src/pages/SignUp/SignUpPage.tsx`, `src/layouts/DashboardLayout.tsx`
- **Root Cause:**
  - `AuthContext` defaulted `isSignedIn: true` whenever `VITE_CLERK_PUBLISHABLE_KEY` was missing or failed to parse cleanly.
  - `ProtectedDashboardOutlet` in `src/routes/AppRoutes.tsx` only guarded routes when `isClerkConfigured && !isSignedIn`, allowing unauthenticated access when unconfigured.
  - `SignInPage` pre-filled `aarav.sharma@studyflow.edu`, included a `"Continue to Workspace"` bypass button, and used a fake reset-password modal.
  - `DashboardLayout` and `DashboardPage` fell back to `INITIAL_USER_PROFILE` (`Aarav Sharma`) when `clerkUser` had not resolved or when `activeStorageUser` was null.

### 2. Missing `<ClerkProvider>` SPA Router Wiring & `/sso-callback` Route
- **Where:** `src/App.tsx`, `src/context/AuthContext.tsx`, `src/routes/AppRoutes.tsx`
- **Root Cause:**
  - `ClerkProvider` was mounted outside `<BrowserRouter>` and did not receive `routerPush`, `routerReplace`, `signInUrl`, `signUpUrl`, `signInFallbackRedirectUrl`, `signUpFallbackRedirectUrl`, or `afterSignOutUrl`.
  - During live browser inspection of `/signin`, submitting an email caused a **full browser reload** when navigating between Clerk factors (`/signin` -> `/signin/factor-one`). In embedded iframe environments using Clerk's dev-browser token (`__clerk_db_jwt`), full-page redirects and missing router callbacks break active sign-in attempts and drop state.
  - `/sso-callback` did not exist in `AppRoutes.tsx`, breaking Google OAuth (`Continue with Google`) redirect completion and Clerk's sign-in-to-sign-up / sign-up-to-sign-in transfer flow.

### 3. Clerk Instance Attribute & Password Strategy Mismatches
- **Observed Live Clerk Environment (`https://pretty-snail-4810.clerk.accounts.dev/v1/environment`):**
  - `user_settings.attributes.phone_number.required` is `true` (`verify_at_sign_up: true`).
  - `user_settings.attributes.username.required` is `true`.
  - `user_settings.password_settings.min_length` is `15` (causing 6–12 character passwords to be rejected by Clerk with *"Your password must contain 15 or more characters"*).
  - `display_config.home_url` / `after_sign_in_url` / `after_sign_up_url` in Clerk Dashboard pointed to `https://pretty-snail-4810.accounts.dev/default-redirect` instead of the StudyFlow `/dashboard` URL.
- **Google-Registered vs Password Sign-In Gap:**
  - Users who initially created their account via **Continue with Google** do not have a Clerk password credential stored unless later added. When returning and typing email + password, Clerk returns `strategy_for_user_invalid`, and the UI lacked a clear email-code / Google OAuth recovery path.

### 4. Legacy Package Conflict & Missing `@clerk/shared` Export
- **Where:** `package.json`, `node_modules/@clerk/shared`
- **Root Cause:**
  - `package.json` retained legacy `"@clerk/clerk-react": "^5.61.12"` alongside `"@clerk/react": "^6.20.1"` and `@clerk/backend`.
  - Installing `@clerk/clerk-react` v5 hoisted `@clerk/shared@3.48.1`, which lacked `@clerk/shared/proxy` exports (`getAutoProxyUrlFromEnvironment`) required by `@clerk/backend@3.37.0` and `@clerk/react@6.20.1`, crashing backend startup (`SyntaxError`) when mixed.

### 5. Absent Backend JWT Verification, Webhooks & PostgreSQL User Sync
- **Where:** `server.ts`, `prisma/schema.prisma`
- **Root Cause:**
  - `server.ts` had no Clerk token verification middleware (`@clerk/backend` `verifyToken`), no Clerk webhook handler (`svix`), no Prisma/PostgreSQL `User` schema keyed on `clerkUserId`, and no protected `/api/*` endpoints.
  - Without backend sync keyed by `clerkUserId`, user sessions could not be authenticated or persisted server-side in PostgreSQL.
