import { apiClient, setAccessToken } from "./client";
import type {
  LoginInput,
  RegisterInput,
  VerifyOtpInput,
} from "@/lib/validators/auth";
import type { AuthUser } from "@/types/api";

export interface AuthSessionResponse {
  user: AuthUser;
  token?: string;
  otpExpiresAt?: string;
  alreadyVerified?: boolean;
}

export const authApi = {
  async register(input: RegisterInput): Promise<AuthSessionResponse> {
    const data = await apiClient.post<AuthSessionResponse>(
      "/auth/register",
      input,
    );
    if (data.token) setAccessToken(data.token);
    return data;
  },

  async login(input: LoginInput): Promise<AuthSessionResponse> {
    const data = await apiClient.post<AuthSessionResponse>("/auth/login", input);
    if (data.token) setAccessToken(data.token);
    return data;
  },

  async verifyOtp(input: VerifyOtpInput): Promise<AuthSessionResponse> {
    const data = await apiClient.post<AuthSessionResponse>(
      "/auth/verify-otp",
      input,
    );
    if (data.token) setAccessToken(data.token);
    return data;
  },

  async resendOtp(email?: string): Promise<{ otpExpiresAt?: string }> {
    return apiClient.post<{ otpExpiresAt?: string }>(
      "/auth/resend-otp",
      email ? { email } : {},
    );
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post("/auth/logout");
    } finally {
      setAccessToken(null);
    }
  },

  async getMe(): Promise<{ user: AuthUser }> {
    return apiClient.get<{ user: AuthUser }>("/auth/me");
  },
};
