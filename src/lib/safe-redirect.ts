/**
 * Ensures redirect paths stay strictly relative to this origin (prevents open redirects).
 */
export function sanitizeRedirectPath(rawPath: string | null | undefined, fallback = "/"): string {
  if (!rawPath) {
    return fallback;
  }

  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }

  return trimmed;
}
