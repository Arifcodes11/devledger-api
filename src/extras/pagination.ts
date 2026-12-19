import type { Context } from "hono";

const MAX_LIMIT = 50;

/** Parse ?page=&limit= into safe, clamped pagination values. */
export const getPagination = (context: Context) => {
  const page = parseInt(context.req.query("page") || "1", 10);
  const limit = parseInt(context.req.query("limit") || "10", 10);

  const safePage = Number.isNaN(page) || page < 1 ? 1 : Math.min(page, 10_000);
  const safeLimit =
    Number.isNaN(limit) || limit < 1 ? 10 : Math.min(limit, MAX_LIMIT);

  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
};
