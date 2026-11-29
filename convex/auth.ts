import { setupGoogle } from "@convex-dev/auth/methods/google/server";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { components, internal } from "./_generated/api";

const auth = setupConvexAuth({ component: components.auth });

export const { signOut, refreshSession, isAuthenticated } = auth;

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(
  auth,
  {
    component: components.authGoogle,
    allowedRedirectOrigins: [
      "http://localhost:3000",
      "https://fibblr.vercel.app",
    ],
  },
).attachUserCallbacks({
  createUser: internal.users.createGoogleUser,
  onSignIn: internal.users.updateGoogleUser,
});
