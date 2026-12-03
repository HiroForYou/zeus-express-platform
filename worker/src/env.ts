/** Bindings and variables available to the Worker (see wrangler.jsonc). */
export interface Bindings {
  DB: D1Database;
  ASSETS: Fetcher;

  // Rate limiting bindings (per Cloudflare location, 60 s windows).
  RL_GLOBAL: RateLimit;
  RL_LOGIN: RateLimit;
  RL_CREATE: RateLimit;
  RL_TRACK: RateLimit;

  /** "development" | "production". Drives cookie Secure flag, CORS and secret checks. */
  APP_ENV: string;
  /** Comma-separated list of allowed cross-origin callers. Empty = same origin only. */
  CORS_ORIGINS?: string;
  /** Secret. HS256 signing key, at least 32 characters. */
  JWT_SECRET: string;
  /** Access token lifetime in seconds (default 900 = 15 min). */
  JWT_EXPIRES_IN?: string;
}

/** Values the auth middleware stores on the context. */
export interface Variables {
  admin: AdminUser;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  userType: string;
  role: string;
}

export type AppEnv = { Bindings: Bindings; Variables: Variables };

export const isProduction = (env: Bindings) => env.APP_ENV === 'production';
