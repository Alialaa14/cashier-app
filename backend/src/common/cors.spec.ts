import { resolveCorsOrigins } from './cors.js';

describe('resolveCorsOrigins', () => {
  it('uses FRONTEND_URL from .env and strips trailing slashes', () => {
    expect(
      resolveCorsOrigins({ frontendUrl: 'http://localhost:5173/' }),
    ).toEqual(['http://localhost:5173']);
  });

  it('supports comma-separated origins in CORS_ORIGINS or FRONTEND_URL', () => {
    expect(
      resolveCorsOrigins({
        corsOrigins: 'http://localhost:5173/, http://127.0.0.1:5173',
        frontendUrl: 'http://ignored.local',
      }),
    ).toEqual(['http://localhost:5173', 'http://127.0.0.1:5173']);

    expect(
      resolveCorsOrigins({
        corsOrigin: 'http://127.0.0.1:4173',
      }),
    ).toEqual(['http://127.0.0.1:4173']);
  });

  it('falls back to local Vite dev origins when no env vars are set', () => {
    expect(resolveCorsOrigins({})).toEqual([
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ]);
  });
});
