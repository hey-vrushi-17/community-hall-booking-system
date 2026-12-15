/**
 * Validates that an internal redirect path is a safe relative path
 * (starts with '/' and does not start with '//', '/\\', or contain control/encoded-slash bypasses).
 */
export function sanitizeRedirectPath(
  path?: string | null,
  fallback = '/my-requests'
): string {
  if (!path) return fallback;
  const trimmed = path.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\r\n\t\0]/.test(trimmed) ||
    /^\/(%2f|%5c)/i.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
