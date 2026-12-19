import { zValidator } from "@hono/zod-validator";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { publicUserSelect } from "../../extras/public-user";
import { prismaClient } from "../../integration/prisma";
import { createSecureRoute } from "../middleware/session-middleware";

export const userRoute = createSecureRoute();

// GET /profile/me — your profile with posts, liked posts, commented posts
userRoute.get("/me", async (context) => {
  const user = context.get("user");

  const getUser = await prismaClient.user.findUnique({
    where: { id: user.id },
    include: {
      posts: {
        include: { author: { select: publicUserSelect } },
        orderBy: { createdAt: "desc" },
        take: 100,
      },
      Like: {
        include: { post: { select: { id: true, title: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      },
      Comment: {
        include: { post: { select: { id: true, title: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      },
    },
  });

  if (!getUser) {
    throw new HTTPException(404, { message: "User not found" });
  }

  return context.json({
    user: {
      id: getUser.id,
      name: getUser.name,
      email: getUser.email,
      about: getUser.about,
      image: getUser.image,
      createdAt: getUser.createdAt,
      posts: getUser.posts,
      likedPosts: getUser.Like.map((like) => ({
        postId: like.post.id,
        title: like.post.title,
        likedAt: like.createdAt,
      })),
      commentedPosts: getUser.Comment.filter((comment) => comment.post).map(
        (comment) => ({
          postId: comment.post!.id,
          title: comment.post!.title,
          commentText: comment.content,
          commentedAt: comment.createdAt,
        })
      ),
    },
  });
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  about: z.string().trim().max(500).nullable().optional(),
  image: z
    .union([
      z
        .string()
        .trim()
        .max(2048)
        .url()
        .refine((value) => /^https?:\/\//i.test(value), {
          message: "Image URL must start with http:// or https://",
        }),
      z.literal(""),
    ])
    .nullable()
    .optional(),
  // Email is intentionally not editable here: changing it must go through
  // the auth provider's verified flow, not a plain profile update.
});

// PATCH /profile/me — update name / about / avatar URL
userRoute.patch(
  "/me",
  zValidator("json", updateProfileSchema),
  async (context) => {
    const user = context.get("user");
    const data = context.req.valid("json");

    const updateUser = await prismaClient.user.update({
      where: { id: user.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.about !== undefined ? { about: data.about || null } : {}),
        ...(data.image !== undefined ? { image: data.image || null } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        about: true,
        image: true,
        createdAt: true,
      },
    });

    return context.json({ user: updateUser });
  }
);
