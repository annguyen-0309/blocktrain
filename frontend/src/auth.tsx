import { createContext, useContext, useMemo, useState, ReactNode } from 'react';
import { User } from './types';

interface AuthContextValue { user: User | null; login: (token: string, user: User) => void; logout: () => void; }
const AuthContext = createContext<AuthContextValue>({ user: null, login: () => undefined, logout: () => undefined });
export function AuthProvider({ children }: { children: ReactNode }) {
  // Start every browser visit as a guest; login is required before entering management.
  const [user, setUser] = useState<User | null>(null);
  const value = useMemo(() => ({ user, login: (token: string, nextUser: User) => { localStorage.setItem('agri_token', token); localStorage.setItem('agri_user', JSON.stringify(nextUser)); setUser(nextUser); }, logout: () => { localStorage.removeItem('agri_token'); localStorage.removeItem('agri_user'); setUser(null); } }), [user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
