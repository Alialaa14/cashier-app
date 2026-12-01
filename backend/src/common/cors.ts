const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function parseOrigins(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);
}

/**
 * Resolve allowed CORS origins from environment configuration.
 * Checks CORS_ORIGINS, CORS_ORIGIN, and FRONTEND_URL before falling back to dev defaults.
 */
export function resolveCorsOrigins(options: {
  corsOrigins?: string;
  corsOrigin?: string;
  frontendUrl?: string;
}): string[] {
  const fromCorsOrigins = parseOrigins(options.corsOrigins);
  if (fromCorsOrigins.length > 0) return fromCorsOrigins;

  const fromCorsOrigin = parseOrigins(options.corsOrigin);
  if (fromCorsOrigin.length > 0) return fromCorsOrigin;

  const fromFrontendUrl = parseOrigins(options.frontendUrl);
  if (fromFrontendUrl.length > 0) return fromFrontendUrl;

  return DEFAULT_CORS_ORIGINS;
}
