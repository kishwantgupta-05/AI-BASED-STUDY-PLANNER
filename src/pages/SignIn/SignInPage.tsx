import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useClerk, useSignIn, useSignUp } from '@clerk/react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { Button } from '../../components/buttons/Button';
import { useAppAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractClerkError } from '../../utils/clerkErrors';
import {
  buildAbsoluteUrl,
  buildSSOCallbackUrl,
  getSafeRedirectTarget,
  isEmbeddedIframe,
  mapSSOErrorParam,
  OAuthPopupClosedError,
  openGoogleOAuthPopup,
  raceWithPopupClosure,
} from '../../utils/clerkOAuth';

const signInSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
  rememberMe: z.boolean().optional(),
});

type SignInFormValues = z.infer<typeof signInSchema>;

type SignInStage = 'credentials' | 'email_code' | 'second_factor';

const REMEMBER_EMAIL_STORAGE_KEY = 'studyflow_last_email';

const ClerkSignInForm: React.FC = () => {
  const clerk = useClerk();
  const { signIn, errors: clerkHookErrors, fetchStatus } = useSignIn();
  const { signUp } = useSignUp();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [stage, setStage] = useState<SignInStage>('credentials');
  const [pendingEmail, setPendingEmail] = useState('');
  const [code, setCode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [popupBlockedHint, setPopupBlockedHint] = useState(false);
  const [offerEmailCodeFallback, setOfferEmailCodeFallback] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const redirectTarget = getSafeRedirectTarget(searchParams.get('redirect_url'));
  const ssoErrorParam = searchParams.get('sso_error');
  const ssoErrorDesc = searchParams.get('sso_error_description');

  const navigateWithDecorate = async (decorateUrl: (url: string) => string, target: string) => {
    const destination = decorateUrl(target);
    if (destination.startsWith('http')) {
      window.location.href = destination;
    } else {
      navigate(destination, { replace: true });
    }
  };

  useEffect(() => {
    const mapped = mapSSOErrorParam(ssoErrorParam, ssoErrorDesc);
    if (mapped) {
      setFormError(mapped);
    }

    if (ssoErrorParam === 'verification_needed' && clerk.loaded) {
      if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
        setPendingEmail(signIn.identifier || '');
        const hasEmailSecondFactor = signIn.supportedSecondFactors.some(
          (f) => f.strategy === 'email_code',
        );
        if (hasEmailSecondFactor) {
          void signIn.mfa.sendEmailCode();
        }
        setCode('');
        setStage('second_factor');
      } else if (signIn.identifier) {
        setPendingEmail(signIn.identifier);
        setOfferEmailCodeFallback(true);
      }
    }
  }, [clerk.loaded, signIn, ssoErrorDesc, ssoErrorParam]);

  const savedEmail = (() => {
    try {
      return window.localStorage.getItem(REMEMBER_EMAIL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  })();

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: savedEmail,
      password: '',
      rememberMe: Boolean(savedEmail),
    },
  });

  const finalizeSession = async () => {
    const { error } = await signIn.finalize({
      navigate: async ({ decorateUrl }) => {
        await navigateWithDecorate(decorateUrl, redirectTarget);
      },
    });

    if (error) {
      setFormError(extractClerkError(error).message);
      return;
    }

    showToast({
      title: 'Welcome back',
      description: 'Signed in to your StudyFlow workspace.',
      variant: 'success',
    });
  };

  const finalizeTransferredSignUp = async () => {
    const { error } = await signUp.finalize({
      navigate: async ({ decorateUrl }) => {
        await navigateWithDecorate(decorateUrl, redirectTarget);
      },
    });

    if (error) {
      setFormError(extractClerkError(error).message);
      return;
    }

    showToast({
      title: 'Account created',
      description: 'Welcome to StudyFlow! Your workspace is ready.',
      variant: 'success',
    });
  };

  const persistRememberedEmail = (email: string, remember?: boolean) => {
    try {
      if (remember) {
        window.localStorage.setItem(REMEMBER_EMAIL_STORAGE_KEY, email);
      } else {
        window.localStorage.removeItem(REMEMBER_EMAIL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage restrictions
    }
  };

  const onSubmitCredentials = async (values: SignInFormValues) => {
    setFormError(null);
    setPopupBlockedHint(false);
    setOfferEmailCodeFallback(false);
    setSubmitting(true);

    const normalizedEmail = values.email.trim();
    persistRememberedEmail(normalizedEmail, values.rememberMe);

    try {
      await signIn.reset();
      const { error } = await signIn.password({
        emailAddress: normalizedEmail,
        password: values.password,
      });

      if (error) {
        const parsed = extractClerkError(error);
        setFormError(parsed.message);
        if (parsed.code === 'strategy_for_user_invalid') {
          setPendingEmail(normalizedEmail);
          setOfferEmailCodeFallback(true);
        }
        return;
      }

      if (signIn.status === 'complete') {
        await finalizeSession();
        return;
      }

      if (signIn.status === 'needs_first_factor') {
        setPendingEmail(normalizedEmail);
        const sendRes = await signIn.emailCode.sendCode();
        if (sendRes.error) {
          setFormError(extractClerkError(sendRes.error).message);
          return;
        }
        setCode('');
        setStage('email_code');
        return;
      }

      if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
        setPendingEmail(normalizedEmail);
        const hasEmailSecondFactor = signIn.supportedSecondFactors.some(
          (f) => f.strategy === 'email_code',
        );
        if (hasEmailSecondFactor) {
          const sendRes = await signIn.mfa.sendEmailCode();
          if (sendRes.error) {
            setFormError(extractClerkError(sendRes.error).message);
            return;
          }
        }
        setCode('');
        setStage('second_factor');
        return;
      }

      setFormError('Additional verification is required to complete sign-in.');
    } catch (err) {
      setFormError(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEmailCodeSignIn = async () => {
    const email = (pendingEmail || getValues('email')).trim();
    if (!email) {
      setFormError('Please enter your email address first.');
      return;
    }

    setFormError(null);
    setPopupBlockedHint(false);
    setSubmitting(true);
    try {
      await signIn.reset();
      const { error } = await signIn.emailCode.sendCode({ emailAddress: email });
      if (error) {
        setFormError(extractClerkError(error).message);
        return;
      }
      setPendingEmail(email);
      setOfferEmailCodeFallback(false);
      setCode('');
      setStage('email_code');
    } catch (err) {
      setFormError(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setFormError('Please enter the verification code from your email.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const { error } = await signIn.emailCode.verifyCode({ code: code.trim() });
      if (error) {
        setFormError(extractClerkError(error).message);
        return;
      }

      if (signIn.status === 'complete') {
        await finalizeSession();
        return;
      }

      if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
        setCode('');
        setStage('second_factor');
        return;
      }

      setFormError('Verification did not complete sign-in. Please request a fresh code.');
    } catch (err) {
      setFormError(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySecondFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setFormError('Please enter your verification code.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const hasEmailSecondFactor = signIn.supportedSecondFactors.some(
        (f) => f.strategy === 'email_code',
      );
      const result = hasEmailSecondFactor
        ? await signIn.mfa.verifyEmailCode({ code: code.trim() })
        : await signIn.mfa.verifyTOTP({ code: code.trim() });

      if (result.error) {
        setFormError(extractClerkError(result.error).message);
        return;
      }

      if (signIn.status === 'complete') {
        await finalizeSession();
        return;
      }

      setFormError('Second-factor verification is incomplete. Please try again.');
    } catch (err) {
      setFormError(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const completePopupGoogleFlow = async () => {
    if (signIn.status === 'complete') {
      await finalizeSession();
      return;
    }

    if (signIn.isTransferable) {
      const transferRes = await signUp.create({ transfer: true });
      if (transferRes.error) {
        setFormError(extractClerkError(transferRes.error).message);
        return;
      }
      if (signUp.status === 'complete') {
        await finalizeTransferredSignUp();
        return;
      }
      if (signUp.status === 'missing_requirements') {
        const params = new URLSearchParams({ sso_error: 'additional_info' });
        if (redirectTarget !== '/dashboard') {
          params.set('redirect_url', redirectTarget);
        }
        navigate(`/signup?${params.toString()}`, { replace: true });
        return;
      }
    }

    if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
      setPendingEmail(signIn.identifier || '');
      const hasEmailSecondFactor = signIn.supportedSecondFactors.some(
        (f) => f.strategy === 'email_code',
      );
      if (hasEmailSecondFactor) {
        await signIn.mfa.sendEmailCode();
      }
      setCode('');
      setStage('second_factor');
      return;
    }

    if (signIn.existingSession?.sessionId) {
      await clerk.setActive({
        session: signIn.existingSession.sessionId,
        navigate: async ({ decorateUrl }) => {
          await navigateWithDecorate(decorateUrl, redirectTarget);
        },
      });
      return;
    }

    const verification = signIn.firstFactorVerification;
    if (verification?.status === 'failed') {
      setFormError(
        extractClerkError(verification.error || { code: 'oauth_callback_failed' }).message,
      );
      return;
    }

    setFormError('Google Sign-In did not finish completing your session. Please try again.');
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setPopupBlockedHint(false);

    if (!clerk.loaded) {
      setFormError('Authentication service is still initializing. Please wait a moment and try again.');
      return;
    }

    // Embedded iframe preview (e.g. Studio iframe) cannot navigate top-frame into accounts.google.com
    // because Google blocks iframe rendering via X-Frame-Options: DENY (403). Use Clerk's popup OAuth flow.
    const inIframe = isEmbeddedIframe();
    let popup: Window | null = null;

    if (inIframe) {
      popup = openGoogleOAuthPopup();
      if (!popup) {
        setPopupBlockedHint(true);
        setFormError(extractClerkError({ code: 'popup_blocked' }).message);
        return;
      }
    }

    setGoogleSubmitting(true);
    try {
      const ssoPromise = signIn.sso({
        strategy: 'oauth_google',
        redirectUrl: buildAbsoluteUrl(redirectTarget),
        redirectCallbackUrl: buildSSOCallbackUrl(redirectTarget, 'signIn'),
        ...(popup ? { popup } : {}),
      });

      const { error } = popup
        ? await raceWithPopupClosure(ssoPromise, popup)
        : await ssoPromise;

      if (error) {
        setFormError(extractClerkError(error).message);
        return;
      }

      if (popup) {
        await completePopupGoogleFlow();
      }
    } catch (err) {
      if (err instanceof OAuthPopupClosedError) {
        setFormError(extractClerkError({ code: 'oauth_cancelled' }).message);
      } else {
        setFormError(extractClerkError(err).message);
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const isBusy = submitting || googleSubmitting || fetchStatus === 'fetching';
  const hookGlobalError = clerkHookErrors.global?.[0]?.message || null;
  const displayedError = formError || hookGlobalError;

  if (stage === 'email_code' || stage === 'second_factor') {
    const isSecondFactor = stage === 'second_factor';
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => {
            setStage('credentials');
            setFormError(null);
            setCode('');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60616B] hover:text-[#171923] dark:text-[#9CA3AF] dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to password sign-in
        </button>

        <div>
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#C69235]/12 text-[#A97518] dark:bg-[#C69235]/20 dark:text-[#E7C98D]">
            {isSecondFactor ? <ShieldCheck className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
            {isSecondFactor ? 'Two-Step Verification' : 'Check Your Email'}
          </h1>
          <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
            Enter the verification code sent to{' '}
            <span className="font-semibold text-[#171923] dark:text-[#F3F4F6]">
              {pendingEmail || 'your email'}
            </span>
            .
          </p>
        </div>

        {displayedError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#DC4545]/30 bg-[#DC4545]/8 p-3 text-xs text-[#C03030] dark:border-[#DC4545]/40 dark:bg-[#DC4545]/15 dark:text-[#F28282]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{displayedError}</span>
          </div>
        )}

        <form
          onSubmit={isSecondFactor ? handleVerifySecondFactor : handleVerifyEmailCode}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="signin-code"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Verification Code
            </label>
            <input
              id="signin-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter 6-digit code"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm tracking-widest text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
            />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={isBusy}>
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying...
              </>
            ) : (
              'Verify & Sign In'
            )}
          </Button>
        </form>

        {!isSecondFactor && (
          <div className="text-center">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleStartEmailCodeSignIn}
              className="text-xs font-medium text-[#A97518] hover:text-[#C69235] disabled:opacity-50 dark:text-[#E7C98D]"
            >
              Resend verification code
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
          Welcome Back
        </h1>
        <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
          Sign in to your StudyFlow account to continue your study plan.
        </p>
      </div>

      {displayedError && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-[#DC4545]/30 bg-[#DC4545]/8 p-3 text-xs text-[#C03030] dark:border-[#DC4545]/40 dark:bg-[#DC4545]/15 dark:text-[#F28282]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{displayedError}</span>
          </div>
          {offerEmailCodeFallback && (
            <button
              type="button"
              onClick={handleStartEmailCodeSignIn}
              disabled={isBusy}
              className="ml-6 inline-flex items-center font-semibold underline hover:no-underline"
            >
              Send a one-time email verification code instead
            </button>
          )}
          {popupBlockedHint && typeof window !== 'undefined' && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-6 inline-flex items-center font-semibold underline hover:no-underline"
            >
              Open StudyFlow in a new browser tab
            </a>
          )}
        </div>
      )}

      <Button
        type="button"
        variant="secondary"
        className="w-full justify-center gap-2.5"
        size="lg"
        disabled={isBusy || !clerk.loaded}
        onClick={handleGoogleSignIn}
      >
        {googleSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.2 7.21 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5 14.01c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.15H1.01C.37 7.43 0 8.88 0 11.65s.37 4.22 1.01 5.5l3.99-3.14z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.08 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.01 6.85l3.99 3.14c.98-2.96 3.74-5.24 7-5.24z"
            />
          </svg>
        )}
        <span>{googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
      </Button>

      <div className="relative flex items-center py-0.5">
        <div className="flex-grow border-t border-[#ECEAE5] dark:border-[#262A36]" />
        <span className="mx-3 shrink text-xs uppercase tracking-wider text-[#60616B] dark:text-[#9CA3AF]">
          or sign in with email
        </span>
        <div className="flex-grow border-t border-[#ECEAE5] dark:border-[#262A36]" />
      </div>

      <form onSubmit={handleSubmit(onSubmitCredentials)} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="signin-email"
            className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
          >
            Email Address
          </label>
          <input
            id="signin-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            placeholder="student@gmail.com"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
          />
          {(errors.email?.message || clerkHookErrors.fields.identifier?.message) && (
            <p className="mt-1 text-xs text-[#DC4545]">
              {errors.email?.message || clerkHookErrors.fields.identifier?.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="signin-password"
            className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="signin-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password')}
              placeholder="Enter your password"
              className="h-10 w-full rounded-lg border border-[#ECEAE5] bg-white pl-3 pr-10 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#60616B] hover:text-[#171923] dark:text-[#9CA3AF]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {(errors.password?.message || clerkHookErrors.fields.password?.message) && (
            <p className="mt-1 text-xs text-[#DC4545]">
              {errors.password?.message || clerkHookErrors.fields.password?.message}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between text-sm">
          <label className="inline-flex items-center gap-2 text-[#60616B] dark:text-[#9CA3AF]">
            <input
              type="checkbox"
              {...register('rememberMe')}
              className="h-4 w-4 rounded border-[#ECEAE5] accent-[#C69235]"
            />
            <span>Remember my email</span>
          </label>
          <Link
            to="/forgot-password"
            className="font-medium text-[#A97518] hover:text-[#C69235] dark:text-[#E7C98D]"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={isBusy}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing In...
            </>
          ) : (
            'Sign In'
          )}
        </Button>
      </form>

      <div className="flex items-center justify-between border-t border-[#ECEAE5] pt-4 text-sm dark:border-[#262A36]">
        <span className="text-[#60616B] dark:text-[#9CA3AF]">New to StudyFlow?</span>
        <Link
          to="/signup"
          className="font-semibold text-[#A97518] hover:text-[#C69235] dark:text-[#E7C98D]"
        >
          Create account
        </Link>
      </div>
    </div>
  );
};

const UnconfiguredSignInNotice: React.FC = () => (
  <div className="space-y-4">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
        Authentication Setup Required
      </h1>
      <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
        Real Clerk authentication is required before accessing the StudyFlow workspace.
      </p>
    </div>
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-[#DC4545]/30 bg-[#DC4545]/8 p-4 text-sm text-[#C03030] dark:border-[#DC4545]/40 dark:bg-[#DC4545]/15 dark:text-[#F28282]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-semibold">Missing Clerk Publishable Key</p>
        <p className="mt-1 text-xs leading-relaxed">
          Configure <code className="font-mono">VITE_CLERK_PUBLISHABLE_KEY</code> in Settings &gt;
          Secrets to enable sign-in.
        </p>
      </div>
    </div>
  </div>
);

export const SignInPage: React.FC = () => {
  const { isClerkConfigured } = useAppAuth();

  return <AuthLayout>{isClerkConfigured ? <ClerkSignInForm /> : <UnconfiguredSignInNotice />}</AuthLayout>;
};
