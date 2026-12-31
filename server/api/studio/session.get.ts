export default defineEventHandler(async (event) => {
  const session = await auth.api.getSession({
    headers: event.headers,
  });

  if (
    !session?.user ||
    session.user.isAnonymous ||
    session.user.id !== process.env.ADMIN_USER_ID
  ) {
    throw createError({
      statusCode: 403,
      statusMessage: "Forbidden",
    });
  }

  await setStudioUserSession(event, {
    providerId: session.user.id,
    name: session.user.name,
    email: session.user.email,
    avatar: session.user.image ?? "",
  });

  return { success: true };
});
