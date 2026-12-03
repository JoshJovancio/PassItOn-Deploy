
export const emailService = {
  async sendOtpEmail({ to, fullName, code, expiresInMinutes }) {
    console.log(
      `[EmailService][DEV] OTP for ${fullName} <${to}>: ${code} (expires in ${expiresInMinutes} min)`,
    );
    return { delivered: false, mode: "console" };
  },
};
