import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { publicUserSelect } from "../../extras/public-user";
import { prismaClient } from "../../integration/prisma";
import { createSecureRoute } from "../middleware/session-middleware";

export const postsRoute = createSecureRoute();

const createPostSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  text: z.string().trim().min(1, "Post text is required").max(10_000),
});

// POST /posts — create a post (authenticated)
postsRoute.post("/", zValidator("json", createPostSchema), async (context) => {
  const user = context.get("user");
  const { title, text } = context.req.valid("json");

  const post = await prismaClient.post.create({
    data: { title, text, authorId: user.id },
    include: { author: { select: publicUserSelect } },
  });

  return context.json(post, 201);
});
