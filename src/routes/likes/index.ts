import { HTTPException } from "hono/http-exception";
import { prismaClient } from "../../integration/prisma";
import {
  createOptionalAuthRoute,
  createSecureRoute,
} from "../middleware/session-middleware";

/**
 * GET /likes/:postId — public count; `liked` reflects the caller when
 * a session cookie is present, otherwise false.
 */
export const likesReadRoute = createOptionalAuthRoute();

likesReadRoute.get("/:postId", async (context) => {
  const { postId } = context.req.param();
  const user = context.get("user");

  const post = await prismaClient.post.findUnique({
    where: { id: postId },
    select: { id: true },
  });
  if (!post) {
    throw new HTTPException(404, { message: "Post not found" });
  }

  const [like, count] = await Promise.all([
    user
      ? prismaClient.like.findFirst({ where: { postId, userId: user.id } })
      : Promise.resolve(null),
    prismaClient.like.count({ where: { postId } }),
  ]);

  return context.json({ liked: !!like, count });
});

/** Authenticated like / unlike. */
export const likesRoute = createSecureRoute();

// POST /likes/:postId
likesRoute.post("/:postId", async (context) => {
  const { postId } = context.req.param();
  const user = context.get("user");

  const post = await prismaClient.post.findUnique({
    where: { id: postId },
    select: { id: true },
  });
  if (!post) {
    throw new HTTPException(404, { message: "Post not found" });
  }

  const existingLike = await prismaClient.like.findUnique({
    where: { postId_userId: { postId, userId: user.id } },
  });
  if (existingLike) {
    throw new HTTPException(409, {
      message: "You've already liked this post",
    });
  }

  const like = await prismaClient.like.create({
    data: { postId, userId: user.id },
  });
  return context.json(like, 201);
});

// DELETE /likes/:postId
likesRoute.delete("/:postId", async (context) => {
  const { postId } = context.req.param();
  const user = context.get("user");

  const existingLike = await prismaClient.like.findUnique({
    where: { postId_userId: { postId, userId: user.id } },
  });
  if (!existingLike) {
    throw new HTTPException(404, { message: "Like not found" });
  }

  await prismaClient.like.delete({
    where: { postId_userId: { postId, userId: user.id } },
  });

  return context.json({ success: true, message: "Like removed" });
});
