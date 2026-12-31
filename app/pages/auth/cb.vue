<script setup lang="ts">
const route = useRoute();

// state: loading
const stateMessage = ref<string | undefined>();
const stateSuccess = ref<boolean>(false);
const stateDevMessage = ref<string | undefined>();

onMounted(async () => {
  try {
    // only admins should be using this
    const { success: nuxtSessionLoggedIn } = await $fetch(
      "/api/studio/session",
    );

    if (!nuxtSessionLoggedIn) {
      stateMessage.value = "Could not login to Nuxt Session";
    }

    // try to add passkey if available
    const { data: passkeys } = await authClient.passkey.listUserPasskeys();

    if (!passkeys || passkeys.length === 0) {
      // add passkey
      // TODO: Research passkey extensions
      const { data: _, error } = await authClient.passkey.addPasskey({
        authenticatorAttachment: "cross-platform",
        returnWebAuthnResponse: true,
      });

      if (error) {
        stateMessage.value =
          "Could not trigger passkey setup. You can try again the next time you log on";
        stateDevMessage.value =
          error.message ?? `Unknown ${error.status} error`;

        setTimeout(
          () => navigateTo((route.params.url as string | undefined) ?? "/"),
          3500,
        );
      }

      // if no error, successfully redirect
      stateSuccess.value = true;
      stateMessage.value = "Successfully Logged In!";

      setTimeout(
        () => navigateTo((route.params.url as string | undefined) ?? "/"),
        3500,
      );
    }
  } catch (err) {
    stateMessage.value = "An error occured while completing login";
    stateDevMessage.value = err instanceof Error ? err.message : err.toString();
  }
});
</script>

<template>
  <div>
    <span>{{ stateMessage }}</span>
    <DevOnly>
      <span>{{ stateDevMessage }}</span>
    </DevOnly>
  </div>
</template>
