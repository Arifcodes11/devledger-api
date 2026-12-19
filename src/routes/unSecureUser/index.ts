import { HTTPException } from "hono/http-exception";
import { publicUserSelect } from "../../extras/public-user";
import { prismaClient } from "../../integration/prisma";
import { createUnsecureRoute } from "../middleware/session-middleware";

export const unSecureUserRoute = createUnsecureRoute();

// GET /users-profile/:userId — public profile (no email exposed)
unSecureUserRoute.get("/:userId", async (context) => {
  const userId = context.req.param("userId");

  const getUser = await prismaClient.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      about: true,
      image: true,
      createdAt: true,
      posts: {
        include: { author: { select: publicUserSelect } },
        orderBy: { createdAt: "desc" },
        take: 100,
      },
    },
  });

  if (!getUser) {
    throw new HTTPException(404, { message: "User not found" });
  }

  return context.json({ user: getUser });
});
