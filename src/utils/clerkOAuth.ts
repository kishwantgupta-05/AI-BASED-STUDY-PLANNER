export function getSafeRedirectTarget(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard';
  }
  return raw;
}

export function buildAbsoluteUrl(pathOrUrl: string): string {
  try {
    return new URL(pathOrUrl).toString();
  } catch {
    if (typeof window !== 'undefined' && window.location?.origin) {
      const normalized = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
      return `${window.location.origin}${normalized}`;
    }
    return pathOrUrl;
  }
}

export function buildSSOCallbackUrl(redirectTarget: string, flow?: 'signIn' | 'signUp'): string {
  const safeTarget = getSafeRedirectTarget(redirectTarget);
  const params = new URLSearchParams();
  if (safeTarget !== '/dashboard') {
    params.set('redirect_url', safeTarget);
  }
  if (flow) {
    params.set('intent', flow);
  }
  const query = params.toString();
  const relative = query ? `/sso-callback?${query}` : '/sso-callback';
  return buildAbsoluteUrl(relative);
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    // Cross-origin frame access throws SecurityError -> definitely inside an iframe
    return true;
  }
}

export function openGoogleOAuthPopup(): Window | null {
  if (typeof window === 'undefined' || typeof window.open !== 'function') {
    return null;
  }

  const width = 520;
  const height = 680;
  const dualScreenLeft = window.screenLeft ?? window.screenX ?? 0;
  const dualScreenTop = window.screenTop ?? window.screenY ?? 0;
  const outerWidth = window.outerWidth || window.innerWidth || 1024;
  const outerHeight = window.outerHeight || window.innerHeight || 768;
  const left = Math.max(0, Math.round(dualScreenLeft + (outerWidth - width) / 2));
  const top = Math.max(0, Math.round(dualScreenTop + (outerHeight - height) / 2));

  try {
    return window.open(
      'about:blank',
      'studyflow_google_oauth',
      `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`,
    );
  } catch {
    return null;
  }
}

export class OAuthPopupClosedError extends Error {
  readonly code = 'oauth_cancelled';
  constructor() {
    super('The Google Sign-In window was closed before authentication completed.');
    this.name = 'OAuthPopupClosedError';
  }
}

export async function raceWithPopupClosure<T>(
  ssoPromise: Promise<T>,
  popup: Window,
  gracePeriodMs = 700,
): Promise<T> {
  let closedTimer: ReturnType<typeof setInterval> | null = null;
  let graceTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (closedTimer !== null) {
      clearInterval(closedTimer);
      closedTimer = null;
    }
    if (graceTimer !== null) {
      clearTimeout(graceTimer);
      graceTimer = null;
    }
  };

  try {
    return await new Promise<T>((resolve, reject) => {
      let settled = false;

      ssoPromise.then(
        (value) => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(value);
        },
        (err) => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(err);
        },
      );

      closedTimer = setInterval(() => {
        if (settled) {
          cleanup();
          return;
        }
        try {
          if (popup.closed) {
            if (closedTimer !== null) {
              clearInterval(closedTimer);
              closedTimer = null;
            }
            graceTimer = setTimeout(() => {
              if (!settled) {
                settled = true;
                cleanup();
                reject(new OAuthPopupClosedError());
              }
            }, gracePeriodMs);
          }
        } catch {
          // Ignore cross-window access issues
        }
      }, 300);
    });
  } finally {
    cleanup();
  }
}

export function mapSSOErrorParam(ssoError: string | null, rawDescription?: string | null): string | null {
  if (!ssoError) return null;
  switch (ssoError) {
    case 'verification_needed':
      return 'Additional verification is required to complete your Google sign-in. Please continue below.';
    case 'additional_info':
      return 'Please complete the remaining required account details to finish creating your StudyFlow account.';
    case 'access_denied':
      return 'Google Sign-In was cancelled before granting permission. Click Continue with Google to try again.';
    case 'oauth_cancelled':
      return 'Google Sign-In was closed before completion. Please try again.';
    case 'popup_blocked':
      return 'Your browser blocked the Google Sign-In popup. Allow popups or open StudyFlow in a full tab.';
    case 'oauth_failed':
      return (
        rawDescription?.trim() ||
        'Google authentication did not complete. Please click Continue with Google to try again.'
      );
    case 'expired_callback':
      return 'Your Google Sign-In session expired. Please click Continue with Google to start a fresh sign-in.';
    default:
      return rawDescription?.trim() || 'Unable to complete Google Sign-In. Please try again.';
  }
}
