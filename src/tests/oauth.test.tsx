import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';

const mockState = vi.hoisted(() => ({
  isClerkConfigured: true,
  isLoaded: true,
  isSignedIn: false,
  clerkLoaded: true,
  clerkSetActive: vi.fn(async () => {}),
  signIn: {
    status: 'needs_identifier' as string,
    isTransferable: false,
    identifier: null as string | null,
    supportedSecondFactors: [] as Array<{ strategy: string }>,
    existingSession: null as { sessionId: string } | null,
    firstFactorVerification: { status: 'unverified', error: null as unknown },
    sso: vi.fn(async () => ({ error: null as unknown })),
    create: vi.fn(async () => ({ error: null as unknown })),
    finalize: vi.fn(async ({ navigate }: { navigate?: (opts: { decorateUrl: (u: string) => string }) => Promise<void> }) => {
      if (navigate) await navigate({ decorateUrl: (u) => u });
      return { error: null as unknown };
    }),
    reset: vi.fn(async () => {}),
    password: vi.fn(async () => ({ error: null as unknown })),
    emailCode: {
      sendCode: vi.fn(async () => ({ error: null as unknown })),
      verifyCode: vi.fn(async () => ({ error: null as unknown })),
    },
    mfa: {
      sendEmailCode: vi.fn(async () => ({ error: null as unknown })),
      verifyEmailCode: vi.fn(async () => ({ error: null as unknown })),
      verifyTOTP: vi.fn(async () => ({ error: null as unknown })),
    },
  },
  signUp: {
    status: null as string | null,
    isTransferable: false,
    emailAddress: null as string | null,
    firstName: null as string | null,
    lastName: null as string | null,
    missingFields: [] as string[],
    unverifiedFields: [] as string[],
    existingSession: null as { sessionId: string } | null,
    verifications: {
      externalAccount: { status: 'unverified', error: null as unknown },
      sendEmailCode: vi.fn(async () => ({ error: null as unknown })),
      verifyEmailCode: vi.fn(async () => ({ error: null as unknown })),
      sendPhoneCode: vi.fn(async () => ({ error: null as unknown })),
      verifyPhoneCode: vi.fn(async () => ({ error: null as unknown })),
    },
    sso: vi.fn(async () => ({ error: null as unknown })),
    create: vi.fn(async () => ({ error: null as unknown })),
    update: vi.fn(async () => ({ error: null as unknown })),
    finalize: vi.fn(async ({ navigate }: { navigate?: (opts: { decorateUrl: (u: string) => string }) => Promise<void> }) => {
      if (navigate) await navigate({ decorateUrl: (u) => u });
      return { error: null as unknown };
    }),
    reset: vi.fn(async () => {}),
    password: vi.fn(async () => ({ error: null as unknown })),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAppAuth: () => ({
    isClerkConfigured: mockState.isClerkConfigured,
    isSignedIn: mockState.isSignedIn,
    isLoaded: mockState.isLoaded,
    clerkUser: null,
    backendStatus: {
      healthChecked: true,
      clerkSecretConfigured: true,
      databaseConfigured: true,
      webhookConfigured: false,
      backendSynced: false,
      syncError: null,
    },
    signOut: async () => {},
    refreshBackendSession: async () => {},
  }),
}));

vi.mock('@clerk/react', () => ({
  useClerk: () => ({
    loaded: mockState.clerkLoaded,
    setActive: mockState.clerkSetActive,
  }),
  useSignIn: () => ({
    signIn: mockState.signIn,
    errors: { global: [], fields: {} },
    fetchStatus: 'idle',
  }),
  useSignUp: () => ({
    signUp: mockState.signUp,
    errors: { global: [], fields: {} },
    fetchStatus: 'idle',
  }),
  HandleSSOCallback: ({
    navigateToApp,
    navigateToSignIn,
    navigateToSignUp,
  }: {
    navigateToApp: (opts: { decorateUrl: (u: string) => string }) => void;
    navigateToSignIn: () => void;
    navigateToSignUp: () => void;
  }) => {
    React.useEffect(() => {
      if (mockState.signIn.status === 'complete') {
        navigateToApp({ decorateUrl: (u) => u });
      } else if (mockState.signUp.status === 'missing_requirements' && mockState.signUp.missingFields.length > 0) {
        navigateToSignUp();
      } else if (mockState.signIn.status === 'needs_second_factor') {
        navigateToSignIn();
      }
    }, [navigateToApp, navigateToSignIn, navigateToSignUp]);
    return <div data-testid="clerk-handle-sso-callback" />;
  },
}));

import { ThemeProvider } from '../context/ThemeContext';
import { SignInPage } from '../pages/SignIn/SignInPage';
import { SignUpPage } from '../pages/SignUp/SignUpPage';
import { SSOCallbackPage } from '../pages/SSOCallback/SSOCallbackPage';

const LocationProbe: React.FC = () => {
  const loc = useLocation();
  return <div data-testid="location">{`${loc.pathname}${loc.search}`}</div>;
};

function renderAt(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ThemeProvider>
        <ToastProvider>
          <Routes>
            <Route path="/signin" element={<><SignInPage /><LocationProbe /></>} />
            <Route path="/signup" element={<><SignUpPage /><LocationProbe /></>} />
            <Route path="/sso-callback" element={<><SSOCallbackPage /><LocationProbe /></>} />
            <Route path="/dashboard" element={<><div data-testid="dashboard-screen">Dashboard</div><LocationProbe /></>} />
            <Route path="/ai-planner" element={<><div data-testid="planner-screen">AI Planner</div><LocationProbe /></>} />
          </Routes>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('Google OAuth Flows (SignIn, SignUp, SSOCallback)', () => {
  const originalTop = window.top;

  beforeEach(() => {
    vi.clearAllMocks();
    mockState.isClerkConfigured = true;
    mockState.isLoaded = true;
    mockState.isSignedIn = false;
    mockState.clerkLoaded = true;
    mockState.signIn.status = 'needs_identifier';
    mockState.signIn.isTransferable = false;
    mockState.signIn.existingSession = null;
    mockState.signIn.firstFactorVerification = { status: 'unverified', error: null };
    mockState.signUp.status = null;
    mockState.signUp.isTransferable = false;
    mockState.signUp.emailAddress = null;
    mockState.signUp.missingFields = [];
    mockState.signUp.unverifiedFields = [];
    mockState.signUp.verifications.externalAccount = { status: 'unverified', error: null };
    Object.defineProperty(window, 'top', { value: window.self, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(window, 'top', { value: originalTop, configurable: true });
    vi.restoreAllMocks();
  });

  it('triggers real Clerk oauth_google redirect with preserved redirect_url on top-level SignInPage', async () => {
    renderAt('/signin?redirect_url=%2Fai-planner');
    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }));

    await waitFor(() => {
      expect(mockState.signIn.sso).toHaveBeenCalledTimes(1);
    });

    expect(mockState.signIn.sso).toHaveBeenCalledWith({
      strategy: 'oauth_google',
      redirectUrl: `${window.location.origin}/ai-planner`,
      redirectCallbackUrl: `${window.location.origin}/sso-callback?redirect_url=%2Fai-planner&intent=signIn`,
    });
  });

  it('uses Clerk popup OAuth flow inside an embedded iframe and finalizes session into dashboard', async () => {
    const fakePopup = { closed: false } as unknown as Window;
    Object.defineProperty(window, 'top', { value: {}, configurable: true });
    vi.spyOn(window, 'open').mockReturnValue(fakePopup);

    mockState.signIn.sso.mockImplementationOnce(async () => {
      mockState.signIn.status = 'complete';
      return { error: null };
    });

    renderAt('/signin');
    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }));

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-screen')).toBeInTheDocument();
    });

    expect(mockState.signIn.sso).toHaveBeenCalledWith(
      expect.objectContaining({
        strategy: 'oauth_google',
        popup: fakePopup,
      }),
    );
    expect(mockState.signIn.finalize).toHaveBeenCalledTimes(1);
  });

  it('shows popup-blocked guidance and new-tab fallback link instead of 403 iframe navigation when popup is blocked', async () => {
    Object.defineProperty(window, 'top', { value: {}, configurable: true });
    vi.spyOn(window, 'open').mockReturnValue(null);

    renderAt('/signin');
    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/popup was blocked/i);
    expect(screen.getByRole('link', { name: /Open StudyFlow in a new browser tab/i })).toBeInTheDocument();
    expect(mockState.signIn.sso).not.toHaveBeenCalled();
  });

  it('completes SignUp missing username and password requirements after Google OAuth transfer', async () => {
    mockState.signUp.status = 'missing_requirements';
    mockState.signUp.emailAddress = 'alex.student@gmail.com';
    mockState.signUp.missingFields = ['username', 'password'];
    mockState.signUp.update.mockImplementationOnce(async () => {
      mockState.signUp.status = 'complete';
      mockState.signUp.missingFields = [];
      return { error: null };
    });

    renderAt('/signup?sso_error=additional_info');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Complete Account Details/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'alex_study' } });
    fireEvent.change(screen.getByLabelText(/Account Password/i), {
      target: { value: 'StrongStudyPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Continue$/i }));

    await waitFor(() => {
      expect(mockState.signUp.update).toHaveBeenCalledWith({
        username: 'alex_study',
        password: 'StrongStudyPass#2026',
      });
      expect(mockState.signUp.finalize).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('dashboard-screen')).toBeInTheDocument();
    });
  });

  it('redirects Google OAuth access_denied cancellation on /sso-callback cleanly back to /signin with message', async () => {
    renderAt('/sso-callback?error=access_denied&intent=signIn');

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/signin?sso_error=access_denied');
      expect(screen.getByRole('alert')).toHaveTextContent(/cancelled before granting permission/i);
    });
  });

  it('displays failed external verification error on /sso-callback instead of an infinite spinner', async () => {
    mockState.signIn.firstFactorVerification = {
      status: 'failed',
      error: { code: 'oauth_token_exchange_error', message: 'Token exchange failed' },
    };

    renderAt('/sso-callback');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Google Sign-In Incomplete/i })).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent(/token verification/i);
      expect(screen.getByRole('link', { name: /Return to Sign In/i })).toBeInTheDocument();
    });
  });
});
