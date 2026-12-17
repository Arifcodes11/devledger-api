import { betterAuthClient } from "../../integration/better-auth";
import { createUnsecureRoute } from "../middleware/session-middleware";

export const authenticationsRoute = createUnsecureRoute();

// All /authentication/* requests are handled by BetterAuth
// (sign-up/email, sign-in/email, sign-out, get-session, ...).
authenticationsRoute.use((context) => {
  return betterAuthClient.handler(context.req.raw);
});
