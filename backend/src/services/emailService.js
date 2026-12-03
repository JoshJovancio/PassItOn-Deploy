import nodemailer from "nodemailer";
import { env } from "../config/env.js";

export const isSmtpConfigured = () =>
  Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

const shouldSendRealEmail = () =>
  env.NODE_ENV !== "test" && isSmtpConfigured();

let cachedTransporter = null;

const getTransporter = () => {
  if (!cachedTransporter) {
    const port = env.SMTP_PORT ?? 587;
    const secure = env.SMTP_SECURE ?? port === 465;

    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
};

/**
 * Email dispatch service using Nodemailer SMTP when configured (non-test),
 * falling back to console logging during automated Jest runs or unconfigured dev.
 */
export const emailService = {
  getMode() {
    return shouldSendRealEmail() ? "smtp" : "console";
  },

  async verifyConnection() {
    if (!isSmtpConfigured()) {
      return { ok: false, reason: "SMTP credentials not configured" };
    }
    await getTransporter().verify();
    return { ok: true };
  },

  async sendOtpEmail({ to, fullName, code, expiresInMinutes }) {
    if (!shouldSendRealEmail()) {
      console.log(
        `[EmailService][CONSOLE] OTP for ${fullName} <${to}>: ${code} (expires in ${expiresInMinutes} min)`,
      );
      return { delivered: false, mode: "console" };
    }

    const from = env.SMTP_FROM || `PassItOn <${env.SMTP_USER}>`;
    const subject = "PassItOn — Verify Your Account (6-Digit OTP)";
    const text = [
      `Hi ${fullName},`,
      "",
      `Your PassItOn verification code is: ${code}`,
      `This code will expire in ${expiresInMinutes} minutes.`,
      "",
      "If you did not create a PassItOn account, you can safely ignore this email.",
    ].join("\n");

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #111827;">
        <h2 style="margin-bottom: 12px;">Verify your PassItOn account</h2>
        <p>Hi ${fullName},</p>
        <p>Use the 6-digit One-Time Password below to verify your account and unlock listing and transaction features:</p>
        <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; background: #f3f4f6; padding: 16px; text-align: center; border-radius: 8px; margin: 20px 0;">
          ${code}
        </div>
        <p style="font-size: 13px; color: #6b7280;">This code expires in ${expiresInMinutes} minutes. If you did not request this, please ignore this email.</p>
      </div>
    `;

    const info = await getTransporter().sendMail({
      from,
      to,
      subject,
      text,
      html,
    });

    return {
      delivered: true,
      mode: "smtp",
      messageId: info.messageId,
    };
  },
};
