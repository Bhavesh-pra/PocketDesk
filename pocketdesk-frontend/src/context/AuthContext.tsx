import { useState, useEffect } from "react";
import type { ReactNode } from "react";

import { logoutSession, refreshSession, clearAccessToken, setAccessToken } from "../services/api";

import { AuthContext } from "./auth";
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const login = (jwt: string, userEmail: string, userRole: string) => {
    sessionStorage.removeItem("sessionId");
    setAccessToken(jwt);
    setToken(jwt);
    setEmail(userEmail);
    setRole(userRole);
  };

  const logout = async () => {
    try {
      await logoutSession();
    } catch {
      // Ignore error on logout
    }
    sessionStorage.removeItem("sessionId");
    setToken(null);
    setEmail(null);
    setRole(null);
    clearAccessToken();
  };

  useEffect(() => {
    const refreshUser = async () => {
      try {
        const data = await refreshSession();
        setAccessToken(data.accessToken);
        setToken(data.accessToken);
        setEmail(data.email || null);
        setRole(data.role || null);
      } catch {
        setToken(null);
        setEmail(null);
        setRole(null);
        clearAccessToken();
      } finally {
        setLoading(false);
      }
    };

    refreshUser();
  }, []);

  return (
    <AuthContext.Provider value={{ token, email, role, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
