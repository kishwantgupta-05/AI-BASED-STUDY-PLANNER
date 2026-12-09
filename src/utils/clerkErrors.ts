export interface ClerkLikeError {
  code?: string;
  message?: string;
  longMessage?: string;
}

export function extractClerkError(err: unknown): { code?: string; message: string } {
  if (!err || typeof err !== 'object') {
    return { message: 'Authentication failed. Please try again.' };
  }

  // Handle arrays of Clerk API errors (e.g. `{ errors: [...] }`)
  const maybeWithErrors = err as {
    errors?: ClerkLikeError[];
    code?: string;
    message?: string;
    longMessage?: string;
  };
  const primary: ClerkLikeError =
    Array.isArray(maybeWithErrors.errors) && maybeWithErrors.errors.length > 0
      ? maybeWithErrors.errors[0]
      : maybeWithErrors;

  const code = primary.code;
  const rawMessage = primary.longMessage || primary.message || '';

  switch (code) {
    case 'form_identifier_not_found':
      return {
        code,
        message:
          'No StudyFlow account was found with this email address. Check the spelling or create a new account.',
      };
    case 'form_password_incorrect':
      return {
        code,
        message: 'Incorrect password. Please try again or use Forgot Password to reset it.',
      };
    case 'form_identifier_exists':
    case 'form_identifier_exists__email_address':
      return {
        code,
        message: 'An account with this email address already exists. Please sign in instead.',
      };
    case 'form_identifier_exists__username':
      return {
        code,
        message: 'That username is already taken. Please choose another username.',
      };
    case 'strategy_for_user_invalid':
      return {
        code,
        message:
          'This account uses Google Sign-In or a one-time email verification code instead of a password.',
      };
    case 'oauth_access_denied':
    case 'access_denied':
      return {
        code,
        message:
          'Google Sign-In was cancelled before granting permission. Click Continue with Google whenever you are ready to try again.',
      };
    case 'oauth_cancelled':
      return {
        code,
        message:
          'The Google Sign-In window was closed before authentication completed. Please try again.',
      };
    case 'popup_blocked':
      return {
        code,
        message:
          'The Google Sign-In popup was blocked in this browser or embedded frame. Allow popups for this site or open StudyFlow in a full browser tab.',
      };
    case 'oauth_token_exchange_error':
    case 'oauth_fetch_user_error':
    case 'oauth_callback_error':
    case 'oauth_callback_failed':
      return {
        code,
        message:
          'Google OAuth could not complete token verification. Please retry Google Sign-In or verify the Clerk Google OAuth configuration.',
      };
    case 'external_account_not_found':
      return {
        code,
        message:
          'No existing account matched that Google profile. Please use Create Account or try Google Sign-In again.',
      };
    case 'external_account_exists':
    case 'identification_exists':
      return {
        code,
        message:
          'This Google account is already linked to an existing StudyFlow profile. Please sign in with that account.',
      };
    case 'form_code_incorrect':
    case 'verification_failed':
      return {
        code,
        message:
          'The verification code is incorrect or invalid. Please check your inbox and try again.',
      };
    case 'verification_expired':
      return {
        code,
        message: 'Your verification code has expired. Click Resend Code to get a fresh one.',
      };
    case 'form_password_pwned':
      return {
        code,
        message:
          'This password appears in public data breaches. Please choose a stronger, unique password.',
      };
    case 'form_password_length_too_short':
      return {
        code,
        message: rawMessage || 'Your password does not meet the minimum length requirement.',
      };
    case 'session_exists':
      return {
        code,
        message: 'You are already signed in to StudyFlow.',
      };
    case 'too_many_requests':
      return {
        code,
        message: 'Too many authentication attempts. Please wait a moment before trying again.',
      };
    case 'protect_check_aborted':
    case 'protect_check_execution_failed':
    case 'protect_check_timed_out':
    case 'protect_check_required':
      return {
        code,
        message:
          'Security verification could not complete. Please refresh the page and try Google Sign-In again.',
      };
    default:
      return {
        code,
        message:
          rawMessage || 'Authentication request failed. Please verify your details and try again.',
      };
  }
}
