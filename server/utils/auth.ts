import { betterAuth } from "better-auth";
import { admin, anonymous, magicLink, openAPI } from "better-auth/plugins";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { i18n, locales } from "@better-auth/i18n";
import type { TranslationDictionary } from "@better-auth/i18n";
import { passkey } from "@better-auth/passkey";

import { db } from "@nuxthub/db";

const ig: TranslationDictionary = {};
const pcm: TranslationDictionary = {};

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  plugins: [
    openAPI(),
    i18n({
      translations: {
        ig,
        pcm,
        en: locales.en,
      },
      detection: ["header", "cookie", "session"],
    }),

    // most users will use anonymous login
    anonymous(),

    // the remaining login methods are for admin that actually work with or edit the site
    passkey(),
    magicLink({
      disableSignUp: true,
      storeToken: "hashed",
      sendMagicLink: async ({ email, token, url }, _) => {
        // retrieve email template and render
        const templ = await renderTemplate(name, {
          email,
          token,
          url,
        });

        await sendEmail(
          [email],
          "Complete Login Attempt to nikechukwu.com",
          templ,
        );
      },
    }),
    admin({
      adminUserIds: [process.env.ADMIN_USER_ID],
    }),
  ],
});
