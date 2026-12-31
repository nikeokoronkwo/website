<script setup lang="ts">
import { z } from "zod";
// state variable
// can be: "loading", "fail" or "success"
type AutoLoginState = "loading" | "fail" | "success";
const autoLogin = ref<AutoLoginState>("loading");

// get query params
const route = useRoute();
const routeParamsSchema = z.object({
  url: z.string().optional(),
});

const routeParams = routeParamsSchema.parse(route);

// logs user in (after email verification) and optionally sets up passkey login (recommended)
async function loginUser(email: string) {
  // send verification email
  const callbackURL = new URL("/auth/cb");
  callbackURL.searchParams.set("url", routeParams.url ?? "/");

  const { data, error } = await authClient.signIn.magicLink({
    email,
    callbackURL: callbackURL.toString(),
    errorCallbackURL: "/auth/error",
  });
}

onMounted(async () => {
  // check if user is logged in
  const { data: session, error: sessionError } = await authClient.getSession();

  // verify session exists and is admin session
  if (session && (session.user.role ?? "user") === "admin") {
    // get user back to where he coming from
    autoLogin.value = "success";

    setTimeout(() => navigateTo(routeParams.url ?? "/"), 3500);
  }

  // try to log user in
  const { data, error } = await authClient.signIn.passkey({
    autoFill: true,
    // extensions, // Optional WebAuthn extensions (e.g., PRF, credProps, largeBlob)
    returnWebAuthnResponse: true,
  });

  if (data) {
    // check admin
    // technically all users with a passkey should be admin, but sanity check
    const { data: newSession } = await authClient.getSession();

    if (newSession?.user.role === "admin") {
      // redirect user
      autoLogin.value = "success";

      setTimeout(() => navigateTo(routeParams.url ?? "/"), 3500);
    } else {
      // something wrong
      // TODO: What do we do here?
    }
  }

  setTimeout(() => {
    autoLogin.value = "fail";
  }, 3200);
});
</script>

<template></template>
