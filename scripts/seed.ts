/**
 * Idempotent seed for DevLedger.
 *
 * Creates (via the BetterAuth sign-up API, so password hashing is correct):
 *   - demo@devledger.app  / Demo@12345  (the public demo account)
 *   - sara@devledger.app  / Demo@12345  (second author for realism)
 * plus ~10 tech posts with comments and likes. Safe to run repeatedly:
 * existing users/posts/comments/likes are detected and skipped.
 *
 * Usage (against Neon):
 *   DATABASE_URL="<neon pooled url>" DIRECT_URL="<neon direct url>" \
 *   BETTER_AUTH_SECRET="<same secret as Render>" \
 *   SERVER_URL="https://devledger-api-ynsy.onrender.com" \
 *   WEB_CLIENT_URL="https://getdevledger.vercel.app" \
 *   npm run seed
 *
 * Or put those values in .env and simply run: npm run seed
 * Run migrations first: npm run db:migrate
 */
import { betterAuthClient } from "../src/integration/better-auth";
import { prismaClient } from "../src/integration/prisma";

type SeedUser = { name: string; email: string; password: string; about: string };

const USERS: SeedUser[] = [
  {
    name: "Demo User",
    email: "demo@devledger.app",
    password: "Demo@12345",
    about:
      "Demo account for DevLedger — explore the feed, post, comment and like. Built by Mohammed Arif.",
  },
  {
    name: "Sara Khan",
    email: "sara@devledger.app",
    password: "Demo@12345",
    about: "Frontend engineer who cares about fast pages and honest loading states.",
  },
];

const POSTS: { authorEmail: string; title: string; text: string }[] = [
  {
    authorEmail: "demo@devledger.app",
    title: "Why I moved my side project from a VM to free tiers (Render + Vercel + Neon)",
    text: "For a portfolio project, a paid VM is money burned while nobody is looking. This app now runs on three free tiers: the Next.js frontend on Vercel, a Hono API on Render, and Postgres on Neon. The catch is cold starts — the API sleeps when idle and the first request can take close to a minute. The fix is mostly UX: honest loading states, a retry on the feed fetch, and a health endpoint so you can tell 'waking up' apart from 'broken'. Total monthly cost: zero, no card on file.",
  },
  {
    authorEmail: "sara@devledger.app",
    title: "Cross-site cookies are where side projects go to die",
    text: "Frontend on one domain, API on another, and suddenly login 'works' but every authenticated request returns 401. The session cookie was being set on the API domain with SameSite=Lax, so the browser never sent it on cross-site fetches. The working combination: SameSite=None; Secure; HttpOnly on the cookie, credentials: 'include' on every fetch, exact origins in CORS (no wildcard with credentials), and the frontend origin in BetterAuth's trustedOrigins. Also: do not check for the cookie in Next.js middleware — it lives on the API domain, so the frontend server never sees it. Guard routes client-side with the session hook instead.",
  },
  {
    authorEmail: "demo@devledger.app",
    title: "Hono + Prisma is a sweet spot for small TypeScript APIs",
    text: "Express is fine, but Hono's typed context, tiny footprint and first-class zod validation make small APIs feel deliberate instead of accumulated. Pair it with Prisma for type-safe queries and migrations, and BetterAuth for email/password sessions, and you get a backend that a single developer can actually hold in their head. This whole API is a handful of route files: posts, feed, search, comments, likes, profile.",
  },
  {
    authorEmail: "sara@devledger.app",
    title: "The SearchBar bug that redirected every page to /feeds",
    text: "Debounced search input in the navbar, useEffect watching the debounced value, empty query pushes /feeds. Sounds harmless — until you realise the effect also runs on mount, so opening your profile page bounced you back to the feed half a second later. Lesson: navigation effects should only fire on user interaction, not on mount. Track whether the user has typed, and only clear back to the feed when they actually erase a query on the search page.",
  },
  {
    authorEmail: "demo@devledger.app",
    title: "Neon Postgres: pooled vs direct connection strings, explained by pain",
    text: "Neon gives you two URLs and they are not interchangeable. The pooled URL (with -pooler in the host) is for runtime queries from your app. The direct URL is for migrations — Prisma needs a real session for advisory locks and DDL. In schema.prisma that maps to url = env(DATABASE_URL) and directUrl = env(DIRECT_URL). Swap them and migrations hang or fail in ways that look like network problems. Ask me how I know.",
  },
  {
    authorEmail: "sara@devledger.app",
    title: "Optimistic likes with TanStack Query: mind your query keys",
    text: "My like button updated instantly in theory and never in practice. The query was cached under ['likes', postId, isAuthenticated] but the optimistic update wrote to ['likes', postId] — a different cache entry nobody was rendering. Optimistic UI is only as good as your key discipline: one canonical key per resource, cancel in-flight queries before mutating, snapshot for rollback, invalidate on settle.",
  },
  {
    authorEmail: "demo@devledger.app",
    title: "Stop returning whole user rows from your API",
    text: "include: { author: true } is convenient and quietly leaks every user's email address to anyone who can see the feed. Same for comments and public profiles. The fix is boring and total: a shared publicUserSelect (id, name, image) used everywhere a user appears in a response, and email only ever returned on your own /profile/me. Convenience includes are how small apps end up in security write-ups.",
  },
  {
    authorEmail: "sara@devledger.app",
    title: "What a good demo account does for a portfolio project",
    text: "Recruiters will not sign up to evaluate your app. A seeded demo login printed right on the landing page — with realistic posts, comments and likes already in place — turns 'trust me, it works' into thirty seconds of clicking around. Seed idempotently (safe to re-run), create the demo user through the real sign-up API so the password hash is genuine, and make the content sound like people, not lorem ipsum.",
  },

  {
    authorEmail: "demo@devledger.app",
    title: "Scaling Postgres without a bigger bill: pooling, indexes, and boring wins",
    text: "Scaling a database usually is not about sharding on day one. For this app the wins were boring: use the pooled connection string at runtime so serverless-style bursts do not exhaust connections, keep migrations on the direct connection, add indexes on the foreign keys you actually filter by (authorId, postId, userId), paginate the feed instead of returning everything, and select only the columns the UI needs. Neon Postgres handles the rest. Measure first, then scale the thing that is actually slow.",
  },
  {
    authorEmail: "sara@devledger.app",
    title: "What people are actually saying about AI agents in production",
    text: "AI agents are great at bounded, verifiable tasks — drafting, summarising, searching your own data with retrieval (RAG) — and shaky at open-ended autonomy. The pattern that keeps working: give the LLM good retrieved context, constrain the output, keep a human approval step for anything irreversible, and log everything. This very site has a small example: natural-language search ranks posts with TF-IDF first, then optionally asks Gemini to summarise only what was retrieved. Retrieval first, generation second.",
  },
];

const COMMENTS: { postTitleIncludes: string; authorEmail: string; content: string }[] = [
  {
    postTitleIncludes: "free tiers",
    authorEmail: "sara@devledger.app",
    content:
      "The cold-start loading message matters more than people think. 'Waking up the free server' turns a perceived bug into a understood trade-off.",
  },
  {
    postTitleIncludes: "Cross-site cookies",
    authorEmail: "demo@devledger.app",
    content:
      "This exact bug ate an evening here. Middleware checking for a cookie that lives on another domain is such a convincing-looking dead end.",
  },
  {
    postTitleIncludes: "Hono + Prisma",
    authorEmail: "sara@devledger.app",
    content: "Typed context plus zod validators is the part I miss most when I go back to plain Express handlers.",
  },
  {
    postTitleIncludes: "Neon Postgres",
    authorEmail: "sara@devledger.app",
    content: "Pooled for runtime, direct for migrations — printing this and taping it to my monitor.",
  },
  {
    postTitleIncludes: "demo account",
    authorEmail: "demo@devledger.app",
    content: "You are literally reading this through the demo account. It works.",
  },
  {
    postTitleIncludes: "whole user rows",
    authorEmail: "sara@devledger.app",
    content: "Audited my own API after reading this and found emails in two responses. Fixed both.",
  },

  {
    postTitleIncludes: "Scaling Postgres",
    authorEmail: "sara@devledger.app",
    content: "Connection pooling is the scaling fix nobody brags about and everybody needs.",
  },
  {
    postTitleIncludes: "AI agents in production",
    authorEmail: "demo@devledger.app",
    content: "Retrieval first, generation second — that ordering is the whole game for trustworthy answers.",
  },
];

async function ensureUser(seed: SeedUser) {
  const existing = await prismaClient.user.findUnique({
    where: { email: seed.email },
  });
  if (existing) {
    console.log(`= user exists: ${seed.email}`);
    return existing;
  }

  // Go through BetterAuth so the password is hashed exactly like a real sign-up.
  await betterAuthClient.api.signUpEmail({
    body: { name: seed.name, email: seed.email, password: seed.password },
  });

  const created = await prismaClient.user.update({
    where: { email: seed.email },
    data: { about: seed.about, emailVerified: true },
  });
  console.log(`+ user created: ${seed.email}`);
  return created;
}

async function main() {
  const usersByEmail = new Map<string, { id: string }>();
  for (const seedUser of USERS) {
    usersByEmail.set(seedUser.email, await ensureUser(seedUser));
  }

  const postsByTitle = new Map<string, { id: string }>();
  for (const seedPost of POSTS) {
    const author = usersByEmail.get(seedPost.authorEmail)!;
    const existing = await prismaClient.post.findFirst({
      where: { title: seedPost.title, authorId: author.id },
      select: { id: true },
    });
    if (existing) {
      console.log(`= post exists: ${seedPost.title.slice(0, 60)}...`);
      postsByTitle.set(seedPost.title, existing);
      continue;
    }
    const created = await prismaClient.post.create({
      data: { title: seedPost.title, text: seedPost.text, authorId: author.id },
      select: { id: true },
    });
    console.log(`+ post created: ${seedPost.title.slice(0, 60)}...`);
    postsByTitle.set(seedPost.title, created);
  }

  for (const seedComment of COMMENTS) {
    const post = [...postsByTitle.entries()].find(([title]) =>
      title.includes(seedComment.postTitleIncludes)
    )?.[1];
    if (!post) continue;
    const author = usersByEmail.get(seedComment.authorEmail)!;
    const existing = await prismaClient.comment.findFirst({
      where: { postId: post.id, userId: author.id, content: seedComment.content },
      select: { id: true },
    });
    if (existing) continue;
    await prismaClient.comment.create({
      data: { postId: post.id, userId: author.id, content: seedComment.content },
    });
    console.log(`+ comment by ${seedComment.authorEmail}`);
  }

  // Cross-likes: each user likes the other's posts (idempotent via upsert).
  for (const seedPost of POSTS) {
    const post = postsByTitle.get(seedPost.title)!;
    for (const [email, user] of usersByEmail) {
      if (email === seedPost.authorEmail) continue;
      await prismaClient.like.upsert({
        where: { postId_userId: { postId: post.id, userId: user.id } },
        create: { postId: post.id, userId: user.id },
        update: {},
      });
    }
  }
  console.log("+ likes ensured");

  console.log("\nSeed complete. Demo login: demo@devledger.app / Demo@12345");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prismaClient.$disconnect();
  });
