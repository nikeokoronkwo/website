import nodemailer from "nodemailer";

const config = useRuntimeConfig();

const transporter = nodemailer.createTransport(
  config.smtpUrl ?? {
    host: config.smtpHost,
    port: parseInt(config.smtpPort!),
    secure: true, // use STARTTLS (upgrade connection to TLS after connecting)
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass,
    },
  },
);

export async function sendEmail(
  to: string[],
  subject: string,
  content: string,
  textContent?: string,
) {
  // Create a transporter using SMTP
  await transporter.verify();

  const info = await transporter.sendMail({
    from: {
      name: "No-Reply Auth at nikechukwu.com",
      address: "auth@nikechukwu.com",
    }, // sender address
    to: to.map((email) => ({ address: email })),
    subject, // subject line
    text: textContent, // plain text body
    html: content, // HTML body
  });

  if (!to.every(info.accepted.includes) && info.rejected.length !== 0) {
    throw new Error(
      `The following addresses did not succeed: ${info.rejectedErrors}`,
    );
  }
}
