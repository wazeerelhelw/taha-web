import type { PermissionModule, RoleKey } from "../settings";
import { apiRequest, clearSessionTokens, refreshAccessToken, setAccessToken } from "./client";

export type StaffPermission = PermissionModule | "hero" | "users" | "audit";

export type StaffUser = {
  id: string;
  name: string;
  email: string;
  role: RoleKey;
  branchId: string | null;
};

export type StaffLoginResponse = {
  mfaRequired?: boolean;
  mfaToken?: string;
  mfaEnrollmentRequired?: boolean;
  accessToken?: string;
  expiresIn?: number;
};

export type StaffMeResponse = {
  user: StaffUser;
  permissions: StaffPermission[];
  mfaEnabled: boolean;
};

export type StaffSessionInfo = {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
};

export const staffAuth = {
  async login(email: string, password: string): Promise<StaffLoginResponse> {
    const res = await apiRequest<StaffLoginResponse>("/api/v1/admin/auth/login", {
      method: "POST",
      channel: "staff",
      skipRefresh: true,
      body: { email: email.trim().toLowerCase(), password },
    });
    if (res.accessToken) {
      setAccessToken("staff", res.accessToken);
    }
    return res;
  },

  async verifyMfa(mfaToken: string, code: string): Promise<{ accessToken: string; expiresIn: number }> {
    const res = await apiRequest<{ accessToken: string; expiresIn: number }>("/api/v1/admin/auth/mfa/verify", {
      method: "POST",
      channel: "staff",
      skipRefresh: true,
      body: { mfaToken, code: code.trim() },
    });
    setAccessToken("staff", res.accessToken);
    return res;
  },

  async enrollMfa(): Promise<{ secret: string; otpauthUri: string }> {
    return apiRequest("/api/v1/admin/auth/mfa/enroll", {
      method: "POST",
      channel: "staff",
    });
  },

  async confirmMfa(code: string): Promise<{ recoveryCodes: string[] }> {
    return apiRequest("/api/v1/admin/auth/mfa/confirm", {
      method: "POST",
      channel: "staff",
      body: { code: code.trim() },
    });
  },

  async me(): Promise<StaffMeResponse> {
    return apiRequest<StaffMeResponse>("/api/v1/admin/auth/me", {
      channel: "staff",
    });
  },

  async refresh(): Promise<string | null> {
    return refreshAccessToken("staff");
  },

  async logout(): Promise<void> {
    try {
      await apiRequest("/api/v1/admin/auth/logout", {
        method: "POST",
        channel: "staff",
        skipRefresh: true,
      });
    } catch {
      /* ignore network/server errors during logout */
    } finally {
      clearSessionTokens("staff");
    }
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const res = await apiRequest<{ accessToken: string }>("/api/v1/admin/auth/password", {
      method: "POST",
      channel: "staff",
      body: { currentPassword, newPassword },
    });
    setAccessToken("staff", res.accessToken);
  },

  async forgotPassword(email: string): Promise<void> {
    await apiRequest("/api/v1/admin/auth/password/forgot", {
      method: "POST",
      channel: "public",
      body: { email: email.trim().toLowerCase() },
    });
  },

  async resetPassword(token: string, newPassword: string): Promise<void> {
    await apiRequest("/api/v1/admin/auth/password/reset", {
      method: "POST",
      channel: "public",
      body: { token, newPassword },
    });
  },

  async listSessions(): Promise<{ data: StaffSessionInfo[] }> {
    return apiRequest("/api/v1/admin/auth/sessions", { channel: "staff" });
  },

  async revokeSession(id: string): Promise<void> {
    await apiRequest(`/api/v1/admin/auth/sessions/${encodeURIComponent(id)}`, {
      method: "DELETE",
      channel: "staff",
    });
  },
};

export type CustomerTokenResponse = {
  accessToken: string;
  expiresIn: number;
  refreshToken?: string;
};

export type CustomerProfile = {
  name: string;
  phone: string;
  email: string | null;
};

export const customerAuth = {
  async register(input: { name: string; phone: string; email?: string; password: string }): Promise<void> {
    const body: Record<string, string> = {
      name: input.name.trim(),
      phone: input.phone.trim(),
      password: input.password,
    };
    if (input.email?.trim()) body["email"] = input.email.trim().toLowerCase();
    await apiRequest("/api/v1/auth/register", {
      method: "POST",
      channel: "public",
      body,
    });
  },

  async verifyRegistration(phone: string, code: string): Promise<CustomerTokenResponse> {
    const res = await apiRequest<CustomerTokenResponse>("/api/v1/auth/register/verify", {
      method: "POST",
      channel: "customer",
      skipRefresh: true,
      body: { phone: phone.trim(), code: code.trim() },
    });
    setAccessToken("customer", res.accessToken);
    return res;
  },

  async login(phone: string, password: string): Promise<CustomerTokenResponse> {
    const res = await apiRequest<CustomerTokenResponse>("/api/v1/auth/login", {
      method: "POST",
      channel: "customer",
      skipRefresh: true,
      body: { phone: phone.trim(), password },
    });
    setAccessToken("customer", res.accessToken);
    return res;
  },

  async refresh(): Promise<string | null> {
    return refreshAccessToken("customer");
  },

  async logout(): Promise<void> {
    try {
      await apiRequest("/api/v1/auth/logout", {
        method: "POST",
        channel: "customer",
        skipRefresh: true,
      });
    } catch {
      /* ignore network/server errors during logout */
    } finally {
      clearSessionTokens("customer");
    }
  },

  async forgotPassword(phone: string): Promise<void> {
    await apiRequest("/api/v1/auth/password/forgot", {
      method: "POST",
      channel: "public",
      body: { phone: phone.trim() },
    });
  },

  async resetPassword(phone: string, code: string, password: string): Promise<void> {
    await apiRequest("/api/v1/auth/password/reset", {
      method: "POST",
      channel: "public",
      body: { phone: phone.trim(), code: code.trim(), password },
    });
  },

  async getMe(): Promise<CustomerProfile> {
    return apiRequest<CustomerProfile>("/api/v1/me", { channel: "customer" });
  },
};
