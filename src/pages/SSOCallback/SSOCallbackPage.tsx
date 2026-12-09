import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HandleSSOCallback, useClerk, useSignIn, useSignUp } from '@clerk/react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useAppAuth } from '../../context/AuthContext';
import { extractClerkError } from '../../utils/clerkErrors';
import { getSafeRedirectTarget } from '../../utils/clerkOAuth';

const ClerkSSOCallbackHandler: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isLoaded, isSignedIn } = useAppAuth();
  const clerk = useClerk();
  const { signIn, fetchStatus: signInFetchStatus } = useSignIn();
  const { signUp, fetchStatus: signUpFetchStatus } = useSignUp();

  const [callbackError, setCallbackError] = useState<string | null>(null);

  const redirectTarget = getSafeRedirectTarget(searchParams.get('redirect_url'));
  const intent = searchParams.get('intent');
  const urlError = searchParams.get('error');
  const urlErrorDescription = searchParams.get('error_description');

  // If the user is already authenticated (e.g. browser refresh/back onto /sso-callback), send them to their workspace.
  useEffect(() => {
    if (isLoaded && isSignedIn) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isLoaded, isSignedIn, navigate, redirectTarget]);

  // Handle explicit OAuth cancellation or provider error query parameters cleanly instead of spinning forever.
  useEffect(() => {
    if (!urlError) return;

    const code = urlError === 'access_denied' ? 'access_denied' : 'oauth_failed';
    const targetPage = intent === 'signUp' ? '/signup' : '/signin';
    const params = new URLSearchParams({ sso_error: code });
    if (redirectTarget !== '/dashboard') {
      params.set('redirect_url', redirectTarget);
    }
    if (urlErrorDescription && urlError !== 'access_denied') {
      params.set('sso_error_description', urlErrorDescription);
    }
    navigate(`${targetPage}?${params.toString()}`, { replace: true });
  }, [intent, navigate, redirectTarget, urlError, urlErrorDescription]);

  // Detect failed OAuth verifications or stalled callback states so /sso-callback never hangs indefinitely.
  useEffect(() => {
    if (!clerk.loaded || isSignedIn || urlError) return;

    const signInFailed =
      !signIn.isTransferable && signIn.firstFactorVerification?.status === 'failed';
    const signUpFailed =
      !signUp.isTransferable && signUp.verifications?.externalAccount?.status === 'failed';

    if (signInFailed) {
      setCallbackError(
        extractClerkError(
          signIn.firstFactorVerification.error || { code: 'oauth_callback_failed' },
        ).message,
      );
      return;
    }

    if (signUpFailed) {
      setCallbackError(
        extractClerkError(
          signUp.verifications.externalAccount.error || { code: 'oauth_callback_failed' },
        ).message,
      );
      return;
    }

    const isFetching = signInFetchStatus === 'fetching' || signUpFetchStatus === 'fetching';
    if (isFetching) return;

    const timer = window.setTimeout(() => {
      setCallbackError((prev) =>
        prev ||
        'Google Sign-In did not return an active verification session. Please return to Sign In and try again.',
      );
    }, 6500);

    return () => window.clearTimeout(timer);
  }, [
    clerk.loaded,
    isSignedIn,
    signIn.firstFactorVerification,
    signIn.isTransferable,
    signInFetchStatus,
    signUp.isTransferable,
    signUp.verifications,
    signUpFetchStatus,
    urlError,
  ]);

  const buildAuthErrorRoute = (base: '/signin' | '/signup', ssoError: string) => {
    const params = new URLSearchParams({ sso_error: ssoError });
    if (redirectTarget !== '/dashboard') {
      params.set('redirect_url', redirectTarget);
    }
    return `${base}?${params.toString()}`;
  };

  if (callbackError) {
    return (
      <div className="space-y-4 text-center sm:text-left">
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#DC4545]/12 text-[#C03030] dark:bg-[#DC4545]/20 dark:text-[#F28282]">
          <AlertCircle className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
          Google Sign-In Incomplete
        </h1>
        <div
          role="alert"
          className="rounded-xl border border-[#DC4545]/30 bg-[#DC4545]/8 p-3 text-xs leading-relaxed text-[#C03030] dark:border-[#DC4545]/40 dark:bg-[#DC4545]/15 dark:text-[#F28282]"
        >
          {callbackError}
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            to={redirectTarget !== '/dashboard' ? `/signin?redirect_url=${encodeURIComponent(redirectTarget)}` : '/signin'}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#C69235] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#B2812B]"
          >
            Return to Sign In
          </Link>
          <Link
            to={redirectTarget !== '/dashboard' ? `/signup?redirect_url=${encodeURIComponent(redirectTarget)}` : '/signup'}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#ECEAE5] px-4 text-sm font-semibold text-[#171923] transition-colors hover:bg-[#FAF9F6] dark:border-[#262A36] dark:text-[#F3F4F6] dark:hover:bg-[#1E222D]"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-center sm:text-left">
      <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#C69235]/12 text-[#C69235] dark:bg-[#C69235]/20">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
        Completing Google Sign-In
      </h1>
      <p className="text-sm text-[#60616B] dark:text-[#9CA3AF]">
        Verifying your Google account and establishing your StudyFlow session...
      </p>
      <HandleSSOCallback
        navigateToApp={({ decorateUrl }) => {
          const target = decorateUrl(redirectTarget);
          if (target.startsWith('http')) {
            window.location.href = target;
          } else {
            navigate(target, { replace: true });
          }
        }}
        navigateToSignIn={() =>
          navigate(buildAuthErrorRoute('/signin', 'verification_needed'), { replace: true })
        }
        navigateToSignUp={() =>
          navigate(buildAuthErrorRoute('/signup', 'additional_info'), { replace: true })
        }
      />
    </div>
  );
};

export const SSOCallbackPage: React.FC = () => {
  const { isClerkConfigured } = useAppAuth();

  return (
    <AuthLayout>
      {isClerkConfigured ? (
        <ClerkSSOCallbackHandler />
      ) : (
        <div className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
            OAuth Callback Unavailable
          </h1>
          <p className="text-sm text-[#60616B] dark:text-[#9CA3AF]">
            Clerk is not configured in this environment.
          </p>
          <Link
            to="/signin"
            className="inline-flex text-sm font-semibold text-[#A97518] hover:text-[#C69235] dark:text-[#E7C98D]"
          >
            Return to Sign In
          </Link>
        </div>
      )}
    </AuthLayout>
  );
};
