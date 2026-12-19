import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import { rateLimit } from "./extras/rate-limit";

import { authenticationsRoute } from "./routes/authentications";
import { commentReadRoute, commentRoute } from "./routes/comments";
import { likesReadRoute, likesRoute } from "./routes/likes";
import { feedRoute } from "./routes/posts/feed";
import { searchRoute } from "./routes/posts/search";
import { aiSearchRoute } from "./routes/posts/ai-search";
import { postsRoute } from "./routes/posts";
import { unSecurePostsRoute } from "./routes/UnsecurePost";
import { unSecureUserRoute } from "./routes/unSecureUser";
import { userRoute } from "./routes/user";
import { allowedOrigins, port } from "./utils/environment";

const app = new Hono();

app.use(
  cors({
    origin: (origin) => {
      if (!origin) return null;
      return allowedOrigins.includes(origin) ? origin : null;
    },
    allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Authorization", "Content-Type"],
    exposeHeaders: ["Content-Length"],
    credentials: true,
    maxAge: 600,
  })
);

app.use("*", logger());

// Security headers on every response (API returns JSON only).
app.use(
  "*",
  secureHeaders({
    xFrameOptions: "DENY",
    xContentTypeOptions: "nosniff",
    referrerPolicy: "no-referrer",
    strictTransportSecurity: "max-age=31536000; includeSubDomains",
    contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    crossOriginResourcePolicy: "cross-site",
  })
);

// Reject oversized JSON bodies early (largest legit payload is a 10k post).
app.use(
  "*",
  bodyLimit({
    maxSize: 64 * 1024,
    onError: (c) => c.json({ message: "Request body too large" }, 413),
  })
);

// Auth abuse protection: strict on credential endpoints, looser elsewhere.
app.use("/authentication/sign-in/*", rateLimit({ name: "auth-signin", limit: 10, windowMs: 15 * 60_000 }));
app.use("/authentication/sign-up/*", rateLimit({ name: "auth-signup", limit: 10, windowMs: 60 * 60_000 }));
app.use("/authentication/*", rateLimit({ name: "auth", limit: 120, windowMs: 15 * 60_000 }));

app.get("/", (c) =>
  c.json({ service: "devledger-api", status: "ok", health: "/health" })
);

app.get("/health", (c) =>
  c.json({
    status: "ok",
    service: "devledger-api",
    timestamp: new Date().toISOString(),
  })
);

// BetterAuth handler (sign-up / sign-in / sign-out / get-session, ...)
app.route("/authentication", authenticationsRoute);

// Public reads
app.route("/posts", unSecurePostsRoute); // GET /posts/:postId
app.route("/users-profile", unSecureUserRoute); // GET /users-profile/:userId
app.route("/feeds/search", searchRoute); // GET /feeds/search?q=
app.route("/comments", commentReadRoute); // GET /comments/:postId, /comments/count/:postId
app.route("/likes", likesReadRoute); // GET /likes/:postId (liked flag if logged in)

// Authenticated routes
app.route("/posts", postsRoute); // POST /posts
app.route("/feeds/ai-search", aiSearchRoute); // POST /feeds/ai-search (natural-language)
app.route("/feeds", feedRoute); // GET /feeds, DELETE /feeds/:postId
app.route("/profile", userRoute); // GET/PATCH /profile/me
app.route("/likes", likesRoute); // POST/DELETE /likes/:postId
app.route("/comments", commentRoute); // POST/PATCH/DELETE comments

app.notFound((c) => c.json({ message: "Not found" }, 404));

app.onError((error, c) => {
  if (error instanceof HTTPException) {
    return c.json({ message: error.message }, error.status);
  }
  console.error(error);
  return c.json({ message: "Internal server error" }, 500);
});

serve(
  {
    fetch: app.fetch,
    port,
    hostname: "0.0.0.0",
  },
  (info) => {
    console.log(`DevLedger API listening on http://0.0.0.0:${info.port}`);
  }
);
