import { Fragment, createContext, startTransition, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api, tokens, type Role, type User } from "./api";
import { setLang, type Lang } from "./i18n";
import { clearQuizDrafts } from "./quizDraft";

interface AuthState {
  user: User | null;
  loading: boolean;
  setSession: (access: string, refresh: string, user: User) => void;
  reload: () => Promise<void>;
  logout: () => void;
  changeLanguage: (lang: Lang) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Boolean(tokens.access));

  const reload = useCallback(async () => {
    if (!tokens.access) {
      setUser(null);
      setLoading(false);
      return;
    }
    const version = tokens.version;
    try {
      const current = await api<User>("/me/");
      if (version !== tokens.version) return;
      clearQuizDrafts(current.id);
      setUser(current);
      if (current.language) setLang(current.language);
    } catch {
      if (version === tokens.version) {
        tokens.clear();
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const setSession = (access: string, refresh: string, u: User) => {
    tokens.start(access, refresh);
    setUser(u);
    setLang(u.language);
  };

  const changeLanguage = async (language: Lang) => {
    if (user) {
      await api("/me/", { method: "PATCH", body: { language } });
      setUser((current) => current?.id === user.id ? { ...current, language } : current);
    }
    setLang(language);
  };

  const logout = () => {
    tokens.clear();
    // Match the router's transition so RequireRole does not redirect a manual sign-out to login.
    startTransition(() => {
      setUser(null);
      navigate("/", { replace: true });
    });
  };

  return (
    <AuthContext.Provider value={{ user, loading, setSession, reload, logout, changeLanguage }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Fragment key={user.id}>{children}</Fragment>;
}
