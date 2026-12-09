import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useClerk, useSignIn, useSignUp } from '@clerk/react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, Mail, ShieldAlert } from 'lucide-react';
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

const signUpSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z.string().min(6, 'Password must be at least 6 characters.'),
    confirmPassword: z.string().min(6, 'Please confirm your password.'),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: 'You must agree to the Terms and Conditions.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type SignUpFormValues = z.infer<typeof signUpSchema>;

type SignUpStep = 'details' | 'missing_fields' | 'verify_email' | 'verify_phone';

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

const ClerkSignUpForm: React.FC = () => {
  const clerk = useClerk();
  const { signUp, errors: clerkHookErrors, fetchStatus } = useSignUp();
  const { signIn } = useSignIn();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [showMissingPassword, setShowMissingPassword] = useState(false);
  const [step, setStep] = useState<SignUpStep>('details');
  const [pendingEmail, setPendingEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [missingPasswordInput, setMissingPasswordInput] = useState('');
  const [missingEmailInput, setMissingEmailInput] = useState('');
  const [missingFirstNameInput, setMissingFirstNameInput] = useState('');
  const [missingLastNameInput, setMissingLastNameInput] = useState('');
  const [missingLegalAccepted, setMissingLegalAccepted] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [popupBlockedHint, setPopupBlockedHint] = useState(false);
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

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const finalizeRegistration = async () => {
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
      title: 'Account verified',
      description: 'Welcome to StudyFlow! Your workspace is ready.',
      variant: 'success',
    });
  };

  const finalizeTransferredSignIn = async () => {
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

  const advanceSignUpLifecycle = async (emailForDisplay: string) => {
    if (signUp.isTransferable) {
      const transferRes = await signIn.create({ transfer: true });
      if (transferRes.error) {
        setFormError(extractClerkError(transferRes.error).message);
        return;
      }
      if (signIn.status === 'complete') {
        await finalizeTransferredSignIn();
        return;
      }
      navigate(`/signin?sso_error=verification_needed`, { replace: true });
      return;
    }

    if (signUp.status === 'complete') {
      await finalizeRegistration();
      return;
    }

    if (signUp.status === 'missing_requirements') {
      const missing = signUp.missingFields || [];
      const unverified = signUp.unverifiedFields || [];

      if (missing.length > 0) {
        setPendingEmail(emailForDisplay || signUp.emailAddress || '');
        if (!missingEmailInput && signUp.emailAddress) {
          setMissingEmailInput(signUp.emailAddress);
        }
        if (!missingFirstNameInput && signUp.firstName) {
          setMissingFirstNameInput(signUp.firstName);
        }
        if (!missingLastNameInput && signUp.lastName) {
          setMissingLastNameInput(signUp.lastName);
        }
        setStep('missing_fields');
        return;
      }

      if (unverified.includes('email_address')) {
        const { error } = await signUp.verifications.sendEmailCode();
        if (error) {
          setFormError(extractClerkError(error).message);
          return;
        }
        setPendingEmail(emailForDisplay || signUp.emailAddress || '');
        setVerificationCode('');
        setStep('verify_email');
        return;
      }

      if (unverified.includes('phone_number')) {
        const { error } = await signUp.verifications.sendPhoneCode();
        if (error) {
          setFormError(extractClerkError(error).message);
          return;
        }
        setVerificationCode('');
        setStep('verify_phone');
        return;
      }
    }

    setFormError('Unable to complete sign-up. Please review your details and try again.');
  };

  useEffect(() => {
    if (ssoErrorParam && ssoErrorParam !== 'additional_info') {
      const mapped = mapSSOErrorParam(ssoErrorParam, ssoErrorDesc);
      if (mapped) {
        setFormError(mapped);
      }
    }

    if (
      clerk.loaded &&
      ssoErrorParam === 'additional_info' &&
      (signUp.status === 'missing_requirements' || signUp.status === 'complete' || signUp.isTransferable)
    ) {
      void advanceSignUpLifecycle(signUp.emailAddress || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clerk.loaded, ssoErrorParam, ssoErrorDesc, signUp.status]);

  const onSubmit = async (values: SignUpFormValues) => {
    setFormError(null);
    setPopupBlockedHint(false);
    setSubmitting(true);

    const normalizedEmail = values.email.trim();
    const { firstName, lastName } = splitFullName(values.fullName);

    try {
      await signUp.reset();
      const { error } = await signUp.password({
        emailAddress: normalizedEmail,
        password: values.password,
        firstName,
        lastName: lastName || undefined,
        legalAccepted: values.acceptTerms,
      });

      if (error) {
        setFormError(extractClerkError(error).message);
        return;
      }

      await advanceSignUpLifecycle(normalizedEmail);
    } catch (err) {
      setFormError(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitMissingFields = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const missing = signUp.missingFields || [];
      const updates: {
        username?: string;
        phoneNumber?: string;
        password?: string;
        emailAddress?: string;
        firstName?: string;
        lastName?: string;
        legalAccepted?: boolean;
      } = {};

      if (missing.includes('username')) {
        if (!usernameInput.trim()) {
          setFormError('Please choose a username.');
          return;
        }
        updates.username = usernameInput.trim();
      }
      if (missing.includes('phone_number')) {
        if (!phoneInput.trim()) {
          setFormError('Please enter your phone number in international format (e.g. +14155550100).');
          return;
        }
        updates.phoneNumber = phoneInput.trim();
      }
      if (missing.includes('password')) {
        if (!missingPasswordInput || missingPasswordInput.length < 8) {
          setFormError('Please enter a password (at least 8 characters, or matching your account policy).');
          return;
        }
        updates.password = missingPasswordInput;
      }
      if (missing.includes('email_address')) {
        if (!missingEmailInput.trim() || !missingEmailInput.includes('@')) {
          setFormError('Please enter a valid email address.');
          return;
        }
        updates.emailAddress = missingEmailInput.trim();
      }
      if (missing.includes('first_name')) {
        if (!missingFirstNameInput.trim()) {
          setFormError('Please enter your first name.');
          return;
        }
        updates.firstName = missingFirstNameInput.trim();
      }
      if (missing.includes('last_name')) {
        if (!missingLastNameInput.trim()) {
          setFormError('Please enter your last name.');
          return;
        }
        updates.lastName = missingLastNameInput.trim();
      }
      if (missing.includes('legal_accepted')) {
        if (!missingLegalAccepted) {
          setFormError('You must agree to the Terms and Conditions.');
          return;
        }
        updates.legalAccepted = true;
      }

      const { error } = await signUp.update(updates);
      if (error) {
        setFormError(extractClerkError(error).message);
        return;
      }

      await advanceSignUpLifecycle(updates.emailAddress || pendingEmail || signUp.emailAddress || '');
    } catch (err) {
      setFormError(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationCode.trim()) {
      setFormError('Please enter the verification code sent to your email.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const { error } = await signUp.verifications.verifyEmailCode({
        code: verificationCode.trim(),
      });
      if (error) {
        setFormError(extractClerkError(error).message);
        return;
      }
      await advanceSignUpLifecycle(pendingEmail);
    } catch (err) {
      setFormError(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verificationCode.trim()) {
      setFormError('Please enter the verification code sent to your phone.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const { error } = await signUp.verifications.verifyPhoneCode({
        code: verificationCode.trim(),
      });
      if (error) {
        setFormError(extractClerkError(error).message);
        return;
      }
      await advanceSignUpLifecycle(pendingEmail);
    } catch (err) {
      setFormError(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendEmailCode = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      const { error } = await signUp.verifications.sendEmailCode();
      if (error) {
        setFormError(extractClerkError(error).message);
        return;
      }
      showToast({
        title: 'Verification code resent',
        description: `Sent a new verification email to ${pendingEmail}.`,
        variant: 'info',
      });
    } catch (err) {
      setFormError(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setFormError(null);
    setPopupBlockedHint(false);

    if (!clerk.loaded) {
      setFormError('Authentication service is still initializing. Please wait a moment and try again.');
      return;
    }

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
      const ssoPromise = signUp.sso({
        strategy: 'oauth_google',
        redirectUrl: buildAbsoluteUrl(redirectTarget),
        redirectCallbackUrl: buildSSOCallbackUrl(redirectTarget, 'signUp'),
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
        const extStatus = signUp.verifications?.externalAccount?.status;
        if (extStatus === 'failed') {
          setFormError(
            extractClerkError(
              signUp.verifications.externalAccount.error || { code: 'oauth_callback_failed' },
            ).message,
          );
          return;
        }

        if (signUp.existingSession?.sessionId) {
          await clerk.setActive({
            session: signUp.existingSession.sessionId,
            navigate: async ({ decorateUrl }) => {
              await navigateWithDecorate(decorateUrl, redirectTarget);
            },
          });
          return;
        }

        await advanceSignUpLifecycle(signUp.emailAddress || '');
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

  if (step === 'missing_fields') {
    const missing = signUp.missingFields || [];
    const needsUsername = missing.includes('username');
    const needsPhone = missing.includes('phone_number');
    const needsPassword = missing.includes('password');
    const needsEmail = missing.includes('email_address');
    const needsFirstName = missing.includes('first_name');
    const needsLastName = missing.includes('last_name');
    const needsLegal = missing.includes('legal_accepted');

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => {
            void signUp.reset();
            setStep('details');
            setFormError(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60616B] hover:text-[#171923] dark:text-[#9CA3AF] dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Start over
        </button>

        <div>
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#C69235]/12 text-[#A97518] dark:bg-[#C69235]/20 dark:text-[#E7C98D]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
            Complete Account Details
          </h1>
          <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
            {pendingEmail
              ? `Finish setting up your account for ${pendingEmail} to enter StudyFlow.`
              : 'Your Clerk configuration requires these fields before creating your account.'}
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

        <form onSubmit={handleSubmitMissingFields} className="space-y-4">
          {needsFirstName && (
            <div>
              <label
                htmlFor="signup-missing-firstname"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                First Name
              </label>
              <input
                id="signup-missing-firstname"
                type="text"
                value={missingFirstNameInput}
                onChange={(e) => setMissingFirstNameInput(e.target.value)}
                placeholder="First name"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
              />
            </div>
          )}

          {needsLastName && (
            <div>
              <label
                htmlFor="signup-missing-lastname"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Last Name
              </label>
              <input
                id="signup-missing-lastname"
                type="text"
                value={missingLastNameInput}
                onChange={(e) => setMissingLastNameInput(e.target.value)}
                placeholder="Last name"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
              />
            </div>
          )}

          {needsEmail && (
            <div>
              <label
                htmlFor="signup-missing-email"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Email Address
              </label>
              <input
                id="signup-missing-email"
                type="email"
                value={missingEmailInput}
                onChange={(e) => setMissingEmailInput(e.target.value)}
                placeholder="student@gmail.com"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
              />
            </div>
          )}

          {needsUsername && (
            <div>
              <label
                htmlFor="signup-username"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Username
              </label>
              <input
                id="signup-username"
                type="text"
                autoComplete="username"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="student_handle"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
              />
            </div>
          )}

          {needsPhone && (
            <div>
              <label
                htmlFor="signup-phone"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Phone Number (E.164)
              </label>
              <input
                id="signup-phone"
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="+14155550100"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
              />
            </div>
          )}

          {needsPassword && (
            <div>
              <label
                htmlFor="signup-missing-password"
                className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
              >
                Account Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="signup-missing-password"
                  type={showMissingPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={missingPasswordInput}
                  onChange={(e) => setMissingPasswordInput(e.target.value)}
                  placeholder="Choose a strong password"
                  className="h-10 w-full rounded-lg border border-[#ECEAE5] bg-white pl-3 pr-10 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
                />
                <button
                  type="button"
                  onClick={() => setShowMissingPassword((prev) => !prev)}
                  aria-label={showMissingPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#60616B] hover:text-[#171923] dark:text-[#9CA3AF]"
                >
                  {showMissingPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {needsLegal && (
            <label className="inline-flex items-start gap-2.5 text-xs text-[#60616B] dark:text-[#9CA3AF]">
              <input
                type="checkbox"
                checked={missingLegalAccepted}
                onChange={(e) => setMissingLegalAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#ECEAE5] accent-[#C69235]"
              />
              <span>I agree to the StudyFlow Terms and Conditions and Privacy Policy.</span>
            </label>
          )}

          <Button type="submit" className="w-full" size="lg" disabled={isBusy}>
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Continuing...
              </>
            ) : (
              'Continue'
            )}
          </Button>
        </form>
      </div>
    );
  }

  if (step === 'verify_email' || step === 'verify_phone') {
    const isPhone = step === 'verify_phone';
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => {
            void signUp.reset();
            setStep('details');
            setFormError(null);
            setVerificationCode('');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60616B] hover:text-[#171923] dark:text-[#9CA3AF] dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Use a different email
        </button>

        <div>
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#C69235]/12 text-[#A97518] dark:bg-[#C69235]/20 dark:text-[#E7C98D]">
            <Mail className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
            {isPhone ? 'Verify Your Phone' : 'Verify Your Email'}
          </h1>
          <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
            We sent a verification code to{' '}
            <span className="font-semibold text-[#171923] dark:text-[#F3F4F6]">
              {isPhone ? phoneInput || 'your phone' : pendingEmail}
            </span>
            . Enter it below to finish creating your account.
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

        <form onSubmit={isPhone ? handleVerifyPhone : handleVerifyEmail} className="space-y-4">
          <div>
            <label
              htmlFor="signup-code"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Verification Code
            </label>
            <input
              id="signup-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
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
              'Verify & Create Account'
            )}
          </Button>
        </form>

        {!isPhone && (
          <div className="text-center">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleResendEmailCode}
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
          Create Your Account
        </h1>
        <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
          Start organizing your subjects, exams, and weekly study blocks.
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
        onClick={handleGoogleSignUp}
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
          or register with email
        </span>
        <div className="flex-grow border-t border-[#ECEAE5] dark:border-[#262A36]" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="signup-name"
            className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
          >
            Full Name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            {...register('fullName')}
            placeholder="Your full name"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-[#DC4545]">{errors.fullName.message}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
          >
            Email Address
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            placeholder="student@gmail.com"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
          />
          {(errors.email?.message || clerkHookErrors.fields.emailAddress?.message) && (
            <p className="mt-1 text-xs text-[#DC4545]">
              {errors.email?.message || clerkHookErrors.fields.emailAddress?.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              {...register('password')}
              placeholder="Minimum 6 characters"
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

        <div>
          <label
            htmlFor="signup-confirm"
            className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
          >
            Confirm Password
          </label>
          <input
            id="signup-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            {...register('confirmPassword')}
            placeholder="Repeat your password"
            className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-[#DC4545]">{errors.confirmPassword.message}</p>
          )}
        </div>

        <div>
          <label className="inline-flex items-start gap-2.5 text-xs text-[#60616B] dark:text-[#9CA3AF]">
            <input
              type="checkbox"
              {...register('acceptTerms')}
              className="mt-0.5 h-4 w-4 rounded border-[#ECEAE5] accent-[#C69235]"
            />
            <span>I agree to the StudyFlow Terms and Conditions and Privacy Policy.</span>
          </label>
          {errors.acceptTerms && (
            <p className="mt-1 text-xs text-[#DC4545]">{errors.acceptTerms.message}</p>
          )}
        </div>

        <div id="clerk-captcha" />

        <Button type="submit" className="w-full" size="lg" disabled={isBusy}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating Account...
            </>
          ) : (
            'Create Account'
          )}
        </Button>
      </form>

      <div className="flex items-center justify-between border-t border-[#ECEAE5] pt-4 text-sm dark:border-[#262A36]">
        <span className="text-[#60616B] dark:text-[#9CA3AF]">Already have an account?</span>
        <Link
          to="/signin"
          className="font-semibold text-[#A97518] hover:text-[#C69235] dark:text-[#E7C98D]"
        >
          Sign In
        </Link>
      </div>
    </div>
  );
};

const UnconfiguredSignUpNotice: React.FC = () => (
  <div className="space-y-4">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
        Registration Unavailable
      </h1>
      <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
        Clerk must be configured to register accounts and send email verification codes.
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
          Secrets to enable sign-up.
        </p>
      </div>
    </div>
  </div>
);

export const SignUpPage: React.FC = () => {
  const { isClerkConfigured } = useAppAuth();

  return <AuthLayout>{isClerkConfigured ? <ClerkSignUpForm /> : <UnconfiguredSignUpNotice />}</AuthLayout>;
};
