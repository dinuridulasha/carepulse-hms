import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, {
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  saveAuthSession,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [sessionNotice, setSessionNotice] = useState('');

  useEffect(() => {
    const handleUnauthorized = (event) => {
      setToken(null);
      setUser(null);
      setSessionNotice(event.detail?.message || 'Session expired. Please sign in again.');
      navigate('/login', { replace: true });
    };

    window.addEventListener('hms:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('hms:unauthorized', handleUnauthorized);
  }, [navigate]);

  const login = useCallback(async (identifier, password) => {
    setSessionNotice('');
    const { data } = await api.post('/auth/login', { identifier, password });
    saveAuthSession(data.token, data.user);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await api.post('/auth/logout');
      }
    } catch {
      // Proceed with client-side cleanup even if token already expired
    } finally {
      clearAuthSession();
      setToken(null);
      setUser(null);
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  const updateUser = useCallback((updatedUser) => {
    setUser((prev) => {
      const nextUser = { ...(prev || {}), ...updatedUser };
      const activeToken = getStoredToken();
      if (activeToken) {
        saveAuthSession(activeToken, nextUser);
      }
      return nextUser;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        sessionNotice,
        clearSessionNotice: () => setSessionNotice(''),
        login,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
