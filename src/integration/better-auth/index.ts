import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prismaClient } from "../prisma";
import {
  allowedOrigins,
  betterAuthSecret,
  isLocalServer,
  serverUrl,
} from "../../utils/environment";

export const betterAuthClient = betterAuth({
  baseURL: serverUrl,
  basePath: "/authentication",
  secret: betterAuthSecret,

  database: prismaAdapter(prismaClient, {
    provider: "postgresql",
  }),

  // Frontend (Vercel) + this API (Render) + localhost dev origins.
  trustedOrigins: allowedOrigins,

  advanced: {
    // The frontend (*.vercel.app) and API (*.onrender.com) are cross-site,
    // so the session cookie must be SameSite=None; Secure in production.
    // Locally (http://localhost) that combination is relaxed for dev.
    defaultCookieAttributes: isLocalServer
      ? {
          sameSite: "lax" as const,
          secure: false,
          httpOnly: true,
          path: "/",
        }
      : {
          sameSite: "none" as const,
          secure: true,
          httpOnly: true,
          path: "/",
        },
    crossSubDomainCookies: {
      enabled: false,
    },
  },

  user: {
    modelName: "User",
    additionalFields: {
      about: {
        type: "string",
        required: false,
        input: false,
      },
    },
  },
  session: {
    modelName: "Session",
    cookieCache: {
      enabled: true,
      maxAge: 60 * 60, // 1 hour
    },
  },
  account: {
    modelName: "Account",
  },
  verification: {
    modelName: "Verification",
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  // Built-in auth rate limiting (in addition to the Hono middleware).
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-up/email": { window: 60, max: 5 },
    },
  },
});
