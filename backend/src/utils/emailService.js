import nodemailer from "nodemailer";
import logger from "./logger.js";

export const createTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: { user, pass },
  });
};

export const sendPasswordResetEmail = async ({ to, resetUrl }) => {
  const transporter = createTransporter();
  if (!transporter) {
    logger.info({ toDomain: to?.split("@")[1] || "unknown" }, "smtp_not_configured_skipping_email");
    return { sent: false, skipped: true };
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  const info = await transporter.sendMail({
    from: `"Kynara.ai" <${from}>`,
    to,
    subject: "Reset your Kynara.ai password",
    text: `You requested a password reset for your Kynara.ai account.\n\nOpen this link within 15 minutes to set a new password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #4f46e5;">Kynara.ai Password Reset</h2>
        <p>You requested a password reset for your Kynara.ai account.</p>
        <p>Click the button below within <strong>15 minutes</strong> to choose a new password:</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background: #4f46e5; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold;">
            Reset Password
          </a>
        </p>
        <p style="color: #64748b; font-size: 12px;">If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });

  logger.info({ messageId: info.messageId }, "password_reset_email_sent");
  return { sent: true, messageId: info.messageId };
};
