"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { authApi } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { notificationsApi } from "@/lib/api/notifications";
import type { AuthUser } from "@/types/api";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  unreadCount: number;
  refreshUser: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const data = await notificationsApi.list({ limit: 1 });
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      setUnreadCount(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await authApi.getMe();
      setUser(data.user);
      await refreshUnreadCount();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        setUnreadCount(0);
      } else {
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const data = await authApi.getMe();
        if (!active) return;
        setUser(data.user);
        try {
          const notifData = await notificationsApi.list({ limit: 1 });
          if (active) setUnreadCount(notifData.unreadCount ?? 0);
        } catch {
          if (active) setUnreadCount(0);
        }
      } catch {
        if (!active) return;
        setUser(null);
        setUnreadCount(0);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadSession();
    return () => {
      active = false;
    };
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setUnreadCount(0);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        unreadCount,
        refreshUser,
        refreshUnreadCount,
        setUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
