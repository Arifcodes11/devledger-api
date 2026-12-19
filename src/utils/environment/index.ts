/**
 * Central environment contract for the DevLedger API.
 *
 * Required (server refuses to start without them):
 *   DATABASE_URL       Neon pooled connection string (runtime queries)
 *   DIRECT_URL         Neon direct connection string (Prisma migrations)
 *   BETTER_AUTH_SECRET Long random secret used to sign sessions
 *   SERVER_URL         Public URL of this API, e.g. https://devledger-api-ynsy.onrender.com
 *   WEB_CLIENT_URL     Frontend origin(s), comma-separated,
 *                      e.g. https://getdevledger.vercel.app
 * Optional:
 *   PORT               Port to listen on (Render injects this; default 3000)
 */

const REQUIRED = [
  "DATABASE_URL",
  "DIRECT_URL",
  "BETTER_AUTH_SECRET",
  "SERVER_URL",
  "WEB_CLIENT_URL",
] as const;

const missing = REQUIRED.filter((key) => !process.env[key]?.trim());

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variable(s): ${missing.join(", ")}. ` +
      "Copy .env.example to .env locally, or set them in your hosting " +
      "provider's environment settings. See README.md for the full contract."
  );
}

const stripTrailingSlash = (value: string) => value.trim().replace(/\/+$/, "");

export const serverUrl = stripTrailingSlash(process.env.SERVER_URL!);

export const betterAuthSecret = process.env.BETTER_AUTH_SECRET!;

/** All allowed frontend origins (WEB_CLIENT_URL may list several). */
export const webClientUrls = process
  .env.WEB_CLIENT_URL!.split(",")
  .map(stripTrailingSlash)
  .filter(Boolean);

/** First frontend origin — kept for convenience/back-compat. */
export const webClientUrl = webClientUrls[0];

/** Local dev origins that are always allowed through CORS / trustedOrigins. */
export const localDevOrigins = [
  "http://localhost:3000",
  "http://localhost:4000",
  "http://localhost:5173",
];

// Only the production frontend, any explicitly configured frontend
// origin(s), and localhost dev origins may call this API with credentials.
export const allowedOrigins = Array.from(
  new Set([
    "https://getdevledger.vercel.app",
    ...webClientUrls,
    ...localDevOrigins,
  ])
);

export const port = process.env.PORT ? Number(process.env.PORT) : 3000;

/** True when running against a local (http) server URL, e.g. in development. */
export const isLocalServer =
  serverUrl.startsWith("http://localhost") ||
  serverUrl.startsWith("http://127.0.0.1");

/** Optional: enables Gemini-generated answers for AI search. */
export const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || null;
export const geminiModel =
  process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
