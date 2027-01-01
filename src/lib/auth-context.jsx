import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { apiFetch, setAccessToken, setOnTokenExpired } from "./api-client";
import { clearAllCache, setCacheScope } from "./data-cache";

const AuthContext = createContext(null);
const API_BASE = import.meta.env.VITE_API_URL || "";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const logoutInFlightRef = useRef(false);
  const pendingLogoutRequestRef = useRef(null);

  const logout = useCallback(async () => {
    if (logoutInFlightRef.current) return;
    logoutInFlightRef.current = true;
    setIsLoggingOut(true);

    // Clear in-memory auth immediately so no further authenticated requests run
    setAccessToken(null);

    // Fire server logout in background so slow/cold-start API never delays UI transition
    const serverLogout =
      typeof navigator !== "undefined" && navigator.onLine === false
        ? Promise.resolve()
        : fetch(`${API_BASE}/api/v1/auth/logout`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            keepalive: true,
          }).catch(() => {});

    pendingLogoutRequestRef.current = serverLogout.finally(() => {
      pendingLogoutRequestRef.current = null;
    });

    // Brief fade-out transition before unmounting workspace to Login screen
    await new Promise((resolve) => setTimeout(resolve, 200));

    clearAllCache();
    setCacheScope("anon");
    setUser(null);
    setIsLoggingOut(false);
    logoutInFlightRef.current = false;
  }, []);

  // Set up token expiration callback
  useEffect(() => {
    setOnTokenExpired(() => {
      clearAllCache();
      setCacheScope("anon");
      setUser(null);
    });
  }, []);

  // Attempt silent refresh on initial application load
  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      try {
        const res = await apiFetch("/api/v1/auth/refresh", { method: "POST" });
        if (res?.data?.accessToken && isMounted) {
          setAccessToken(res.data.accessToken);
          setCacheScope(res.data.user?._id || res.data.user?.email || "user");
          setUser(res.data.user);
        }
      } catch (_err) {
        // No valid session cookie found; user will see login screen
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (identifier, password) => {
    // Wait briefly if a background logout request is still settling so its cookie clear won't race login
    if (pendingLogoutRequestRef.current) {
      await Promise.race([
        pendingLogoutRequestRef.current,
        new Promise((resolve) => setTimeout(resolve, 800)),
      ]);
    }

    const res = await apiFetch("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });

    if (res?.data?.accessToken) {
      setAccessToken(res.data.accessToken);
      setCacheScope(res.data.user?._id || res.data.user?.email || "user");
      setUser(res.data.user);
      return res.data.user;
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    const res = await apiFetch("/api/v1/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    // Update user local state to clear mustChangePassword
    if (user) {
      setUser({ ...user, mustChangePassword: false });
    }

    return res?.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        isLoggingOut,
        login,
        logout,
        changePassword,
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

