import { env } from "../config/env.js";

const RESEND_API_URL = "https://api.resend.com/emails";
const DEFAULT_FROM = "PassItOn <onboarding@resend.dev>";

export const isEmailApiConfigured = () => Boolean(env.RESEND_API_KEY);

const shouldSendRealEmail = () =>
  env.NODE_ENV !== "test" && isEmailApiConfigured();

export const buildOtpEmailPayload = ({ to, fullName, code, expiresInMinutes }) => {
  const from = env.EMAIL_FROM || env.SMTP_FROM || DEFAULT_FROM;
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

  return {
    from,
    to: [to],
    subject,
    text,
    html,
  };
};

export const sendViaResendApi = async (payload, apiKey = env.RESEND_API_KEY) => {
  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = data?.message || data?.name || response.statusText;
    throw new Error(`Resend API error (${response.status}): ${detail}`);
  }

  return {
    delivered: true,
    mode: "resend",
    messageId: data.id,
  };
};

/**
 * Email dispatch service using Resend HTTPS API (https://api.resend.com/emails),
 * falling back to console logging under NODE_ENV=test or when RESEND_API_KEY is unset.
 */
export const emailService = {
  getMode() {
    return shouldSendRealEmail() ? "resend" : "console";
  },

  async sendOtpEmail({ to, fullName, code, expiresInMinutes }) {
    if (!shouldSendRealEmail()) {
      console.log(
        `[EmailService][CONSOLE] OTP for ${fullName} <${to}>: ${code} (expires in ${expiresInMinutes} min)`,
      );
      return { delivered: false, mode: "console" };
    }

    const payload = buildOtpEmailPayload({
      to,
      fullName,
      code,
      expiresInMinutes,
    });

    return sendViaResendApi(payload);
  },
};
