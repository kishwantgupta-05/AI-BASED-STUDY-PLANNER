import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ClerkProvider, useAuth as useClerkAuth, useUser as useClerkUser } from '@clerk/react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import {
  apiRequest,
  setActiveStorageUser,
  setAuthTokenGetter,
  setRemotePersistenceEnabled,
} from '../api/client';

function extractClerkPublishableKey(raw?: string): string {
  if (!raw) return '';
  const match = raw.match(/pk_(?:test|live)_[A-Za-z0-9_=-]+/);
  return match ? match[0] : '';
}

const CLERK_PUBLISHABLE_KEY = extractClerkPublishableKey(
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
export const isClerkConfigured = Boolean(CLERK_PUBLISHABLE_KEY);

export interface ClerkUserInfo {
  id: string;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  displayName: string;
  email: string | null;
  imageUrl: string | null;
  createdAt: string | null;
}

export interface BackendAuthStatus {
  healthChecked: boolean;
  clerkSecretConfigured: boolean;
  databaseConfigured: boolean;
  webhookConfigured: boolean;
  backendSynced: boolean;
  syncError: string | null;
}

interface BackendAuthMeResponse {
  user: {
    id: string;
    clerkUserId: string;
    email: string;
    fullName: string;
    university: string;
    major: string;
    avatarUrl: string;
    studyStreakDays: number;
    memberSince: string;
  };
}

interface HealthResponse {
  clerkFrontendConfigured?: boolean;
  clerkSecretConfigured?: boolean;
  databaseConfigured?: boolean;
  webhookConfigured?: boolean;
  aiConfigured?: boolean;
}

interface AppAuthState {
  isClerkConfigured: boolean;
  isSignedIn: boolean;
  isLoaded: boolean;
  clerkUser: ClerkUserInfo | null;
  backendStatus: BackendAuthStatus;
  signOut: () => Promise<void>;
  refreshBackendSession: () => Promise<void>;
}

const DEFAULT_BACKEND_STATUS: BackendAuthStatus = {
  healthChecked: false,
  clerkSecretConfigured: false,
  databaseConfigured: false,
  webhookConfigured: false,
  backendSynced: false,
  syncError: null,
};

const AuthContext = createContext<AppAuthState>({
  isClerkConfigured: false,
  isSignedIn: false,
  isLoaded: true,
  clerkUser: null,
  backendStatus: DEFAULT_BACKEND_STATUS,
  signOut: async () => {},
  refreshBackendSession: async () => {},
});

const ClerkAuthBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isSignedIn, isLoaded, getToken, signOut } = useClerkAuth();
  const { user } = useClerkUser();
  const queryClient = useQueryClient();

  const [backendStatus, setBackendStatus] = useState<BackendAuthStatus>(DEFAULT_BACKEND_STATUS);

  // Keep latest Clerk getToken getter wired into our API client in memory only (never localStorage)
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  useEffect(() => {
    setAuthTokenGetter(async () => {
      try {
        return await getTokenRef.current();
      } catch {
        return null;
      }
    });
    return () => {
      setAuthTokenGetter(null);
    };
  }, []);

  const activeUserId = user?.id ?? null;
  setActiveStorageUser(activeUserId);

  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (prevUserIdRef.current !== activeUserId) {
      const isInitialMount = prevUserIdRef.current === undefined;
      prevUserIdRef.current = activeUserId;
      setActiveStorageUser(activeUserId);
      if (!activeUserId) {
        setRemotePersistenceEnabled(false);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('studyflow:user-changed'));
      }
      if (!isInitialMount || activeUserId !== null) {
        void queryClient.clear();
      }
    }
  }, [activeUserId, queryClient]);

  const syncWithBackend = useCallback(async () => {
    let health: HealthResponse = {};
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        health = (await res.json()) as HealthResponse;
      }
    } catch {
      // Backend health endpoint may not be mounted in isolated Vitest runs
    }

    const clerkSecretConfigured = Boolean(health.clerkSecretConfigured);
    const databaseConfigured = Boolean(health.databaseConfigured);
    const webhookConfigured = Boolean(health.webhookConfigured);

    if (!isLoaded || !isSignedIn || !activeUserId) {
      setRemotePersistenceEnabled(false);
      setBackendStatus({
        healthChecked: true,
        clerkSecretConfigured,
        databaseConfigured,
        webhookConfigured,
        backendSynced: false,
        syncError: null,
      });
      return;
    }

    if (!clerkSecretConfigured || !databaseConfigured) {
      setRemotePersistenceEnabled(false);
      setBackendStatus({
        healthChecked: true,
        clerkSecretConfigured,
        databaseConfigured,
        webhookConfigured,
        backendSynced: false,
        syncError: !clerkSecretConfigured
          ? 'CLERK_SECRET_KEY is not configured on the backend server.'
          : 'DATABASE_URL is not configured for PostgreSQL persistence.',
      });
      return;
    }

    try {
      await apiRequest<BackendAuthMeResponse>('/v1/auth/me');
      setRemotePersistenceEnabled(true);
      setBackendStatus({
        healthChecked: true,
        clerkSecretConfigured,
        databaseConfigured,
        webhookConfigured,
        backendSynced: true,
        syncError: null,
      });
      void queryClient.invalidateQueries();
    } catch (err) {
      setRemotePersistenceEnabled(false);
      const message = err instanceof Error ? err.message : 'Unable to verify backend session.';
      setBackendStatus({
        healthChecked: true,
        clerkSecretConfigured,
        databaseConfigured,
        webhookConfigured,
        backendSynced: false,
        syncError: message,
      });
    }
  }, [activeUserId, isLoaded, isSignedIn, queryClient]);

  useEffect(() => {
    if (!isLoaded) return;
    void syncWithBackend();
  }, [isLoaded, isSignedIn, activeUserId, syncWithBackend]);

  const email = user?.primaryEmailAddress?.emailAddress ?? null;
  const derivedName =
    user?.fullName?.trim() ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    user?.username ||
    (email ? email.split('@')[0] : null) ||
    'Student';

  return (
    <AuthContext.Provider
      value={{
        isClerkConfigured: true,
        isSignedIn: Boolean(isSignedIn),
        isLoaded,
        clerkUser: user
          ? {
              id: user.id,
              fullName: user.fullName ?? null,
              firstName: user.firstName ?? null,
              lastName: user.lastName ?? null,
              displayName: derivedName,
              email,
              imageUrl: user.imageUrl ?? null,
              createdAt: user.createdAt
                ? new Date(user.createdAt).toLocaleDateString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })
                : null,
            }
          : null,
        backendStatus,
        signOut: async () => {
          setActiveStorageUser(null);
          setRemotePersistenceEnabled(false);
          await signOut({ redirectUrl: '/' });
          queryClient.clear();
        },
        refreshBackendSession: syncWithBackend,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

const RouterAwareClerkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();

  return (
    <ClerkProvider
      publishableKey={CLERK_PUBLISHABLE_KEY}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/signin"
      signUpUrl="/signup"
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
      afterSignOutUrl="/"
    >
      <ClerkAuthBridge>{children}</ClerkAuthBridge>
    </ClerkProvider>
  );
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const inRouter = useInRouterContext();

  if (isClerkConfigured) {
    if (inRouter) {
      return <RouterAwareClerkProvider>{children}</RouterAwareClerkProvider>;
    }
    return (
      <ClerkProvider
        publishableKey={CLERK_PUBLISHABLE_KEY}
        signInUrl="/signin"
        signUpUrl="/signup"
        signInFallbackRedirectUrl="/dashboard"
        signUpFallbackRedirectUrl="/dashboard"
        afterSignOutUrl="/"
      >
        <ClerkAuthBridge>{children}</ClerkAuthBridge>
      </ClerkProvider>
    );
  }

  return (
    <AuthContext.Provider
      value={{
        isClerkConfigured: false,
        isSignedIn: false,
        isLoaded: true,
        clerkUser: null,
        backendStatus: DEFAULT_BACKEND_STATUS,
        signOut: async () => {},
        refreshBackendSession: async () => {},
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAppAuth() {
  return useContext(AuthContext);
}
