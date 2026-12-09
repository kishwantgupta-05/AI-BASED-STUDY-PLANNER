import test from 'node:test';
import assert from 'node:assert/strict';
import { extractClerkError } from './clerkErrors';
import {
  buildSSOCallbackUrl,
  getSafeRedirectTarget,
  mapSSOErrorParam,
} from './clerkOAuth';

test('extractClerkError maps Clerk error codes cleanly for existing Gmail, password, and Google OAuth cases', () => {
  const notFound = extractClerkError({
    errors: [{ code: 'form_identifier_not_found', message: 'Not found' }],
  });
  assert.equal(notFound.code, 'form_identifier_not_found');
  assert.match(notFound.message, /No StudyFlow account/i);

  const wrongPassword = extractClerkError({
    errors: [{ code: 'form_password_incorrect', longMessage: 'Password is incorrect.' }],
  });
  assert.equal(wrongPassword.code, 'form_password_incorrect');
  assert.match(wrongPassword.message, /Incorrect password/i);

  const duplicateEmail = extractClerkError({
    errors: [{ code: 'form_identifier_exists' }],
  });
  assert.equal(duplicateEmail.code, 'form_identifier_exists');
  assert.match(duplicateEmail.message, /already exists/i);

  const oauthOnlyAccount = extractClerkError({
    errors: [{ code: 'strategy_for_user_invalid' }],
  });
  assert.equal(oauthOnlyAccount.code, 'strategy_for_user_invalid');
  assert.match(oauthOnlyAccount.message, /Google Sign-In|email verification code/i);

  const denied = extractClerkError({
    errors: [{ code: 'oauth_access_denied' }],
  });
  assert.equal(denied.code, 'oauth_access_denied');
  assert.match(denied.message, /cancelled/i);

  const popupBlocked = extractClerkError({ code: 'popup_blocked' });
  assert.equal(popupBlocked.code, 'popup_blocked');
  assert.match(popupBlocked.message, /popup was blocked/i);

  const cancelled = extractClerkError({ code: 'oauth_cancelled' });
  assert.equal(cancelled.code, 'oauth_cancelled');
  assert.match(cancelled.message, /closed before authentication completed/i);

  const tokenErr = extractClerkError({ code: 'oauth_token_exchange_error' });
  assert.equal(tokenErr.code, 'oauth_token_exchange_error');
  assert.match(tokenErr.message, /token verification/i);

  const extNotFound = extractClerkError({ code: 'external_account_not_found' });
  assert.equal(extNotFound.code, 'external_account_not_found');
  assert.match(extNotFound.message, /No existing account matched/i);

  const expired = extractClerkError({
    errors: [{ code: 'verification_expired' }],
  });
  assert.equal(expired.code, 'verification_expired');
  assert.match(expired.message, /expired/i);

  const fallback = extractClerkError(null);
  assert.match(fallback.message, /Authentication failed/i);
});

test('clerkOAuth helpers sanitize redirect targets, build callback URLs, and map sso_error params', () => {
  assert.equal(getSafeRedirectTarget('/ai-planner'), '/ai-planner');
  assert.equal(getSafeRedirectTarget('https://evil.example.com'), '/dashboard');
  assert.equal(getSafeRedirectTarget('//evil.example.com'), '/dashboard');
  assert.equal(getSafeRedirectTarget(null), '/dashboard');

  assert.equal(buildSSOCallbackUrl('/dashboard', 'signIn'), '/sso-callback?intent=signIn');
  assert.equal(
    buildSSOCallbackUrl('/ai-planner', 'signUp'),
    '/sso-callback?redirect_url=%2Fai-planner&intent=signUp',
  );

  assert.match(mapSSOErrorParam('access_denied') || '', /cancelled/i);
  assert.match(mapSSOErrorParam('additional_info') || '', /required account details/i);
  assert.equal(mapSSOErrorParam('oauth_failed', 'Custom Google error'), 'Custom Google error');
  assert.equal(mapSSOErrorParam(null), null);
});
