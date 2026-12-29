import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { API_BASE_URL } from '@/utils/api';
import { disconnectMultiplayerSocket, getMultiplayerSocket } from '@/services/multiplayerSocket';

export interface WcaEventStat {
  eventId: string;
  label: string;
  singleMs?: number | null;
  avgMs?: number | null;
  singleMoves?: number | null;
  avgMoves?: number | null;
  worldRankSingle?: number | null;
  worldRankAvg?: number | null;
  nationalRankSingle?: number | null;
  nationalRankAvg?: number | null;
}

export interface WcaStats {
  threeByThreeSingleMs?: number | null;
  threeByThreeAvgMs?: number | null;
  worldRankSingle?: number | null;
  worldRankAvg?: number | null;
  nationalRankSingle?: number | null;
  nationalRankAvg?: number | null;
  competitionsCount?: number | null;
  events?: WcaEventStat[];
  updatedAt?: string | null;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  username?: string;
  about?: string;
  avatar?: string;
  isAdmin?: boolean;
  suspended?: boolean;
  elo?: number;
  bestElo?: number;
  multiplayerWins?: number;
  multiplayerLosses?: number;
  multiplayerStreak?: number;
  emailVerified?: boolean;
  hasPassword?: boolean;
  needsOnboarding?: boolean;
  googleLinked?: boolean;
  wcaId?: string | null;
  wcaVerified?: boolean;
  wcaName?: string | null;
  wcaCountryIso2?: string | null;
  wcaAvatarUrl?: string | null;
  wcaLinkedAt?: string | null;
  wcaStats?: WcaStats | null;
  createdAt: string;
  equippedBadges?: (string | null)[];
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string) => Promise<void>;
  signup: (token: string) => Promise<void>;
  logout: () => void;
  getAuthHeaders: () => Record<string, string>;
  refetchUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('cubora_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const getAuthHeaders = useCallback((): Record<string, string> => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [token]);

  const logout = useCallback(() => {
    disconnectMultiplayerSocket();
    localStorage.removeItem('cubora_token');
    setToken(null);
    setUser(null);
    setIsLoading(false);
  }, []);

  // Immediately kick suspended or deleted users if backend closes their active Socket.IO session
  useEffect(() => {
    if (!token || !user) return;

    const handleSuspended = (payload?: { reason?: string }) => {
      logout();
      if (typeof window !== 'undefined') {
        const errCode = payload?.reason === 'ACCOUNT_DELETED' ? 'account_deleted' : 'account_suspended';
        window.location.assign(`/login?oauth_error=${encodeURIComponent(errCode)}`);
      }
    };

    const bind = () => {
      const sock = getMultiplayerSocket();
      if (!sock) return null;
      sock.off('account:suspended', handleSuspended);
      sock.on('account:suspended', handleSuspended);
      return sock;
    };

    let boundSocket = bind();
    const interval = window.setInterval(() => {
      if (!boundSocket || boundSocket !== getMultiplayerSocket()) {
        boundSocket = bind();
      }
    }, 5000);

    return () => {
      window.clearInterval(interval);
      if (boundSocket) {
        boundSocket.off('account:suspended', handleSuspended);
      }
    };
  }, [token, user, logout]);

  const fetchUser = useCallback(async (authToken: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();
      if (data.success) {
        setUser(data.data);
      } else {
        // Token is invalid/expired
        logout();
      }
    } catch (err) {
      console.error('Failed to authenticate active session profile:', err);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (token) {
      fetchUser(token);
    } else {
      setIsLoading(false);
    }
  }, [token, fetchUser]);

  const login = useCallback(async (newToken: string) => {
    localStorage.setItem('cubora_token', newToken);
    setToken(newToken);
    setIsLoading(true);
    await fetchUser(newToken);
  }, [fetchUser]);

  const signup = useCallback(async (newToken: string) => {
    localStorage.setItem('cubora_token', newToken);
    setToken(newToken);
    setIsLoading(true);
    await fetchUser(newToken);
  }, [fetchUser]);

  const refetchUser = useCallback(async () => {
    if (token) {
      await fetchUser(token);
    }
  }, [token, fetchUser]);

  const contextValue = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: !!user,
      isLoading,
      login,
      signup,
      logout,
      getAuthHeaders,
      refetchUser,
    }),
    [user, token, isLoading, login, signup, logout, getAuthHeaders, refetchUser]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be called inside an AuthProvider wrapper.');
  }
  return context;
};
