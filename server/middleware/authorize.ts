import { AppError } from '../utils/apiResponse.ts';

export function assertResourceOwner(
  resourceUserId: string,
  authenticatedUserId: string,
  resourceLabel = 'resource',
): void {
  if (resourceUserId !== authenticatedUserId) {
    throw new AppError(
      `Forbidden: Cannot access another user's ${resourceLabel}.`,
      403,
      'FORBIDDEN_RESOURCE',
    );
  }
}
