import type { Context, Next } from "hono";

/**
 * In-memory fixed-window rate limiter.
 *
 * Free-tier note: state lives in this single process, so limits reset on
 * restart/redeploy and are per-instance. That is acceptable for the current
 * single Render instance; move to Redis/a shared store before scaling out.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

const clientKey = (context: Context): string => {
  // Render/Cloudflare set x-forwarded-for; take the first (client) hop.
  const forwarded = context.req.header("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return context.req.header("cf-connecting-ip") ?? "unknown";
};

export const rateLimit = (options: {
  name: string;
  limit: number;
  windowMs: number;
  keyByUser?: boolean;
}) => {
  return async (context: Context, next: Next) => {
    const user = context.get("user" as never) as { id?: string } | undefined;
    const identity =
      options.keyByUser && user?.id ? `user:${user.id}` : `ip:${clientKey(context)}`;
    const key = `${options.name}:${identity}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    // Opportunistic cleanup so the map cannot grow unbounded.
    if (buckets.size > 10_000) {
      for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    }

    context.header("RateLimit-Limit", String(options.limit));
    context.header(
      "RateLimit-Remaining",
      String(Math.max(0, options.limit - bucket.count))
    );
    context.header(
      "RateLimit-Reset",
      String(Math.ceil((bucket.resetAt - now) / 1000))
    );

    if (bucket.count > options.limit) {
      context.header(
        "Retry-After",
        String(Math.ceil((bucket.resetAt - now) / 1000))
      );
      return context.json(
        { message: "Too many requests — please wait and try again." },
        429
      );
    }
    return next();
  };
};
