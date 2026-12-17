import { HTTPException } from "hono/http-exception";
import { publicUserSelect } from "../../extras/public-user";
import { prismaClient } from "../../integration/prisma";
import { createUnsecureRoute } from "../middleware/session-middleware";

export const unSecurePostsRoute = createUnsecureRoute();

// GET /posts/:postId — public single-post read
unSecurePostsRoute.get("/:postId", async (context) => {
  const { postId } = context.req.param();

  const post = await prismaClient.post.findUnique({
    where: { id: postId },
    include: { author: { select: publicUserSelect } },
  });

  if (!post) {
    throw new HTTPException(404, { message: "Post not found" });
  }

  return context.json(post);
});
