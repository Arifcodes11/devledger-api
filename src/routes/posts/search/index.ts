import { publicUserSelect } from "../../../extras/public-user";
import { prismaClient } from "../../../integration/prisma";
import { createUnsecureRoute } from "../../middleware/session-middleware";

export const searchRoute = createUnsecureRoute();

// GET /feeds/search?q=keyword&limit=10&offset=0 — public search
searchRoute.get("", async (context) => {
  const query = (context.req.query("q") ?? "").trim().slice(0, 200);
  const rawLimit = parseInt(context.req.query("limit") ?? "10", 10);
  const rawOffset = parseInt(context.req.query("offset") ?? "0", 10);
  const limit = Number.isNaN(rawLimit) ? 10 : Math.min(Math.max(rawLimit, 1), 50);
  const offset = Number.isNaN(rawOffset) ? 0 : Math.min(Math.max(rawOffset, 0), 10_000);

  if (!query) {
    return context.json({
      success: true,
      data: [],
      meta: { count: 0, limit, offset },
    });
  }

  const searchResults = await prismaClient.post.findMany({
    where: {
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { text: { contains: query, mode: "insensitive" } },
      ],
    },
    take: limit,
    skip: offset,
    orderBy: { createdAt: "desc" },
    include: { author: { select: publicUserSelect } },
  });

  return context.json({
    success: true,
    data: searchResults,
    meta: { count: searchResults.length, limit, offset },
  });
});
