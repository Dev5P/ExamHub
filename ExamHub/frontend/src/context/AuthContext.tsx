// Keeps the logged-in user in React state so every component can read it with useAuth().
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api, clearToken, getToken, saveToken } from '../services/api';
import { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On page refresh, restore the session if a token is saved
  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    api<User>('GET', '/auth/me')
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const data = await api<{ token: string; user: User }>('POST', '/auth/login', { email, password });
    saveToken(data.token);
    setUser(data.user);
    return data.user;
  }

  async function register(name: string, email: string, password: string) {
    const data = await api<{ token: string; user: User }>('POST', '/auth/register', { name, email, password });
    saveToken(data.token);
    setUser(data.user);
    return data.user;
  }

  function logout() {
    clearToken();
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
