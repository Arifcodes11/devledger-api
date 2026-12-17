import type { Session, User } from "better-auth";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { betterAuthClient } from "../../integration/better-auth";
import { Hono } from "hono";

export type SecureSession = {
  Variables: {
    user: User;
    session: Session;
  };
};

export type OptionalSession = {
  Variables: {
    user: User | null;
    session: Session | null;
  };
};

export const createUnsecureRoute = (): Hono => {
  return new Hono();
};

export const createSecureRoute = (): Hono<SecureSession> => {
  const route = new Hono<SecureSession>();
  route.use(authenticationMiddleware);
  return route;
};

/** Route group where a session is read when present but not required. */
export const createOptionalAuthRoute = (): Hono<OptionalSession> => {
  const route = new Hono<OptionalSession>();
  route.use(optionalAuthenticationMiddleware);
  return route;
};

export const authenticationMiddleware = createMiddleware<SecureSession>(
  async (context, next) => {
    const session = await betterAuthClient.api.getSession({
      headers: context.req.raw.headers,
    });

    if (!session) {
      throw new HTTPException(401, {
        message: "You must be logged in to do that.",
      });
    }

    context.set("user", session.user as User);
    context.set("session", session.session as Session);
    return next();
  }
);

export const optionalAuthenticationMiddleware =
  createMiddleware<OptionalSession>(async (context, next) => {
    try {
      const session = await betterAuthClient.api.getSession({
        headers: context.req.raw.headers,
      });
      context.set("user", (session?.user as User) ?? null);
      context.set("session", (session?.session as Session) ?? null);
    } catch {
      context.set("user", null);
      context.set("session", null);
    }
    return next();
  });
