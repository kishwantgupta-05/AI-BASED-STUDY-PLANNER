import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSignIn } from '@clerk/react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Mail } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { Button } from '../../components/buttons/Button';
import { useAppAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractClerkError } from '../../utils/clerkErrors';

type ResetStep = 'email' | 'code' | 'new_password';

const ClerkForgotPasswordFlow: React.FC = () => {
  const { signIn, fetchStatus } = useSignIn();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [step, setStep] = useState<ResetStep>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isBusy = submitting || fetchStatus === 'fetching';

  const handleSendResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setErrorMsg('Please enter the email address associated with your account.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      await signIn.reset();
      const createRes = await signIn.create({ identifier: trimmed });
      if (createRes.error) {
        setErrorMsg(extractClerkError(createRes.error).message);
        return;
      }

      const sendRes = await signIn.resetPasswordEmailCode.sendCode();
      if (sendRes.error) {
        setErrorMsg(extractClerkError(sendRes.error).message);
        return;
      }

      setCode('');
      setStep('code');
    } catch (err) {
      setErrorMsg(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const sendRes = await signIn.resetPasswordEmailCode.sendCode();
      if (sendRes.error) {
        setErrorMsg(extractClerkError(sendRes.error).message);
        return;
      }
      showToast({
        title: 'Reset code resent',
        description: `Sent a new password reset code to ${email.trim()}.`,
        variant: 'info',
      });
    } catch (err) {
      setErrorMsg(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setErrorMsg('Please enter the verification code from your email.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
      if (error) {
        setErrorMsg(extractClerkError(error).message);
        return;
      }

      if (signIn.status === 'needs_new_password') {
        setStep('new_password');
        return;
      }

      setErrorMsg('Unable to advance password reset. Please request a fresh code.');
    } catch (err) {
      setErrorMsg(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const { error } = await signIn.resetPasswordEmailCode.submitPassword({ password });
      if (error) {
        setErrorMsg(extractClerkError(error).message);
        return;
      }

      if (signIn.status === 'complete') {
        const finalizeRes = await signIn.finalize({
          navigate: async ({ decorateUrl }) => {
            const target = decorateUrl('/dashboard');
            if (target.startsWith('http')) {
              window.location.href = target;
            } else {
              navigate(target, { replace: true });
            }
          },
        });
        if (finalizeRes.error) {
          setErrorMsg(extractClerkError(finalizeRes.error).message);
          return;
        }
        showToast({
          title: 'Password reset',
          description: 'Your password has been updated and you are signed in.',
          variant: 'success',
        });
        return;
      }

      setErrorMsg('Additional verification is required after setting your password.');
    } catch (err) {
      setErrorMsg(extractClerkError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link
        to="/signin"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60616B] hover:text-[#171923] dark:text-[#9CA3AF] dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Sign In
      </Link>

      <div>
        <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#C69235]/12 text-[#A97518] dark:bg-[#C69235]/20 dark:text-[#E7C98D]">
          {step === 'code' ? <Mail className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
          {step === 'email' && 'Reset Your Password'}
          {step === 'code' && 'Enter Reset Code'}
          {step === 'new_password' && 'Choose a New Password'}
        </h1>
        <p className="mt-1.5 text-sm text-[#60616B] dark:text-[#9CA3AF]">
          {step === 'email' && 'Enter your registered email address and we will send you a reset code.'}
          {step === 'code' && `Enter the 6-digit password reset code sent to ${email.trim()}.`}
          {step === 'new_password' && 'Set a new password for your StudyFlow account.'}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#DC4545]/30 bg-[#DC4545]/8 p-3 text-xs text-[#C03030] dark:border-[#DC4545]/40 dark:bg-[#DC4545]/15 dark:text-[#F28282]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {step === 'email' && (
        <form onSubmit={handleSendResetCode} className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Registered Email Address
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@gmail.com"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
            />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={isBusy}>
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending Code...
              </>
            ) : (
              'Send Reset Code'
            )}
          </Button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={handleVerifyResetCode} className="space-y-4">
          <div>
            <label
              htmlFor="reset-code"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Reset Verification Code
            </label>
            <input
              id="reset-code"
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
              'Verify Code'
            )}
          </Button>

          <div className="text-center">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleResendCode}
              className="text-xs font-medium text-[#A97518] hover:text-[#C69235] disabled:opacity-50 dark:text-[#E7C98D]"
            >
              Resend reset code
            </button>
          </div>
        </form>
      )}

      {step === 'new_password' && (
        <form onSubmit={handleSubmitNewPassword} className="space-y-4">
          <div>
            <label
              htmlFor="reset-new-password"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              New Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="reset-new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter a new password"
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
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="block text-sm font-medium text-[#171923] dark:text-[#F3F4F6]"
            >
              Confirm New Password
            </label>
            <input
              id="reset-confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat your new password"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#ECEAE5] bg-white px-3 text-sm text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
            />
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={isBusy}>
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Updating Password...
              </>
            ) : (
              'Reset Password & Sign In'
            )}
          </Button>
        </form>
      )}
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { isClerkConfigured } = useAppAuth();

  return (
    <AuthLayout>
      {isClerkConfigured ? (
        <ClerkForgotPasswordFlow />
      ) : (
        <div className="space-y-4">
          <Link
            to="/signin"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#60616B] hover:text-[#171923] dark:text-[#9CA3AF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-[#171923] dark:text-[#F3F4F6]">
            Password Reset Unavailable
          </h1>
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#DC4545]/30 bg-[#DC4545]/8 p-4 text-xs text-[#C03030] dark:border-[#DC4545]/40 dark:bg-[#DC4545]/15 dark:text-[#F28282]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Configure <code className="font-mono">VITE_CLERK_PUBLISHABLE_KEY</code> to send real
              Clerk password reset emails.
            </span>
          </div>
        </div>
      )}
    </AuthLayout>
  );
};
