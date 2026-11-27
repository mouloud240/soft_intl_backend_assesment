import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "../lib/api";
import type { User, Tenant } from "../types";

interface AuthContextType {
  user: User | null;
  tenant: Tenant | null;
  enabledFeatures: string[];
  hasFeature: (featureKey: string) => boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [enabledFeatures, setEnabledFeatures] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshSession = useCallback(async () => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setUser(null);
      setTenant(null);
      setEnabledFeatures([]);
      setIsLoading(false);
      return;
    }

    try {
      const response = await api.get("/api/auth/me");
      const { user: userData, tenant: tenantData, enabledFeatures: features } = response.data.data;
      setUser(userData);
      setTenant(tenantData || null);
      setEnabledFeatures(features || []);
    } catch {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      setUser(null);
      setTenant(null);
      setEnabledFeatures([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await api.post("/api/auth/login", { email, password });
      const { accessToken, refreshToken, user: userData, tenant: tenantData, enabledFeatures: features } =
        response.data.data;

      localStorage.setItem("access_token", accessToken);
      localStorage.setItem("refresh_token", refreshToken);

      if (features !== undefined && tenantData !== undefined) {
        setUser(userData);
        setTenant(tenantData || null);
        setEnabledFeatures(features || []);
      } else {
        const meResponse = await api.get("/api/auth/me", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const me = meResponse.data.data;
        setUser(me.user);
        setTenant(me.tenant || null);
        setEnabledFeatures(me.enabledFeatures || []);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      const refreshToken = localStorage.getItem("refresh_token");
      if (refreshToken) {
        await api.post("/api/auth/logout", { refreshToken });
      }
    } catch {
      // Ignore logout errors
    } finally {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      setUser(null);
      setTenant(null);
      setEnabledFeatures([]);
    }
  };

  const hasFeature = useCallback(
    (featureKey: string) => {
      if (user?.role === "SUPER_ADMIN") return true;
      return enabledFeatures.includes(featureKey);
    },
    [user, enabledFeatures]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        tenant,
        enabledFeatures,
        hasFeature,
        login,
        logout,
        isLoading,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
