import { zValidator } from "@hono/zod-validator";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { publicUserSelect } from "../../extras/public-user";
import { prismaClient } from "../../integration/prisma";
import {
  createSecureRoute,
  createUnsecureRoute,
} from "../middleware/session-middleware";
import { rateLimit } from "../../extras/rate-limit";

const commentSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(2_000),
});

/** Public comment reads (post pages are viewable without logging in). */
export const commentReadRoute = createUnsecureRoute();

// GET /comments/count/:postId
commentReadRoute.get("/count/:postId", async (context) => {
  const { postId } = context.req.param();
  const count = await prismaClient.comment.count({ where: { postId } });
  return context.json(count);
});

// GET /comments/:postId
commentReadRoute.get("/:postId", async (context) => {
  const { postId } = context.req.param();
  const comments = await prismaClient.comment.findMany({
    where: { postId },
    orderBy: { createdAt: "desc" },
    take: 500,
    include: { user: { select: publicUserSelect } },
  });
  return context.json(comments);
});

/** Authenticated comment writes. */
export const commentRoute = createSecureRoute();

// POST /comments/:postId
commentRoute.post(
  "/:postId",
  rateLimit({ name: "create-comment", limit: 60, windowMs: 60 * 60_000, keyByUser: true }),
  zValidator("json", commentSchema),
  async (context) => {
    const { postId } = context.req.param();
    const user = context.get("user");
    const { content } = context.req.valid("json");

    const post = await prismaClient.post.findUnique({
      where: { id: postId },
      select: { id: true },
    });
    if (!post) {
      throw new HTTPException(404, { message: "Post not found" });
    }

    const comment = await prismaClient.comment.create({
      data: { content, userId: user.id, postId },
      include: { user: { select: publicUserSelect } },
    });
    return context.json(comment, 201);
  }
);

// PATCH /comments/:commentId — edit your own comment
commentRoute.patch(
  "/:commentId",
  zValidator("json", commentSchema),
  async (context) => {
    const { commentId } = context.req.param();
    const user = context.get("user");
    const { content } = context.req.valid("json");

    const existing = await prismaClient.comment.findFirst({
      where: { id: commentId, userId: user.id },
      select: { id: true },
    });
    if (!existing) {
      throw new HTTPException(404, { message: "Comment not found" });
    }

    const comment = await prismaClient.comment.update({
      where: { id: commentId },
      data: { content },
      include: { user: { select: publicUserSelect } },
    });
    return context.json(comment);
  }
);

// DELETE /comments/:commentId — delete your own comment
commentRoute.delete("/:commentId", async (context) => {
  const { commentId } = context.req.param();
  const user = context.get("user");

  const existing = await prismaClient.comment.findFirst({
    where: { id: commentId, userId: user.id },
    select: { id: true },
  });
  if (!existing) {
    throw new HTTPException(404, { message: "Comment not found" });
  }

  const comment = await prismaClient.comment.delete({
    where: { id: commentId },
    include: { user: { select: publicUserSelect } },
  });
  return context.json(comment);
});
