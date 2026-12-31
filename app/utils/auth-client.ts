import { createAuthClient } from "better-auth/vue";
import {
  anonymousClient,
  adminClient,
  magicLinkClient,
} from "better-auth/client/plugins";
import { passkeyClient } from "@better-auth/passkey/client";

export const authClient = createAuthClient({
  plugins: [
    adminClient(),
    anonymousClient(),
    passkeyClient(),
    magicLinkClient(),
  ],
});
export const { signIn, signUp, signOut, useSession } = authClient;
