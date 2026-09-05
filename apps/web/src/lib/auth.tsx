import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { getHealth } from './api';

interface AuthContextType {
  token: string | null;
  setToken: (token: string | null) => void;
  logout: () => void;
  isAuthenticated: boolean;
  /** False when the API runs with AUTH_DISABLED — the dashboard then skips the login screen. */
  authRequired: boolean;
  /** True while we are still asking the API whether a password is needed. */
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  token: null,
  setToken: () => {},
  logout: () => {},
  isAuthenticated: false,
  authRequired: true,
  loading: false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(() =>
    localStorage.getItem('token')
  );
  const [authRequired, setAuthRequired] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    getHealth()
      .then((health) => {
        if (!cancelled) setAuthRequired(health.authRequired !== false);
      })
      .catch(() => {
        // API unreachable — assume a password is needed rather than opening up.
        if (!cancelled) setAuthRequired(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setToken = (t: string | null) => {
    setTokenState(t);
    if (t) {
      localStorage.setItem('token', t);
    } else {
      localStorage.removeItem('token');
    }
  };

  const logout = () => setToken(null);

  return (
    <AuthContext.Provider
      value={{
        token,
        setToken,
        logout,
        isAuthenticated: authRequired === false || !!token,
        authRequired: authRequired !== false,
        loading: authRequired === null && !token,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
