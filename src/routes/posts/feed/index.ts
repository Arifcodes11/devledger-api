import { HTTPException } from "hono/http-exception";
import { getPagination } from "../../../extras/pagination";
import { publicUserSelect } from "../../../extras/public-user";
import { prismaClient } from "../../../integration/prisma";
import { createSecureRoute } from "../../middleware/session-middleware";

export const feedRoute = createSecureRoute();

// GET /feeds?page=1&limit=10 — latest posts, newest first (authenticated)
feedRoute.get("", async (context) => {
  const { page, limit, skip } = getPagination(context);

  const [data, total] = await Promise.all([
    prismaClient.post.findMany({
      include: { author: { select: publicUserSelect } },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip,
    }),
    prismaClient.post.count(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return context.json({
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    data,
  });
});

// DELETE /feeds/:postId — delete your own post (authenticated)
feedRoute.delete("/:postId", async (context) => {
  const { postId } = context.req.param();
  const user = context.get("user");

  const existing = await prismaClient.post.findFirst({
    where: { id: postId, authorId: user.id },
    select: { id: true },
  });

  if (!existing) {
    throw new HTTPException(404, { message: "Post not found" });
  }

  const post = await prismaClient.post.delete({
    where: { id: postId },
    include: { author: { select: publicUserSelect } },
  });

  return context.json(post);
});
