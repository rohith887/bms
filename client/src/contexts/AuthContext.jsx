import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authService from '../services/authService';
import { setAccessToken, getAccessToken, registerAuthDependencies } from '../utils/axiosInstance';
import { isTokenExpired } from '../utils/tokenUtils';

const AuthContext = createContext(null);

export function AuthContextProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessTokenState] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Register with Axios interceptor so it can call refresh/logout
  useEffect(() => {
    registerAuthDependencies(
      { logout: () => handleLogout(false) },
      authService
    );
  }, []);

 useEffect(() => {
  (async () => {
    try {
      const response = await authService.refresh();
      const payload = response.data.data;

      if (payload?.accessToken) {
        setAccessToken(payload.accessToken);
        setAccessTokenState(payload.accessToken);

        try {
          const jwtPayload = JSON.parse(
            atob(payload.accessToken.split('.')[1])
          );

          const userData = {
            userId: jwtPayload.userId,
            fullName: jwtPayload.fullName,
            role: jwtPayload.role,
            mustChangePassword: !!jwtPayload.mustChangePassword,
          };

          setUser(userData);
          setIsAuthenticated(true);
        } catch (e) {
          // JWT parse failed
        }
      }
    } catch (e) {
      const existingToken = getAccessToken();
      if (existingToken) {
        try {
          const jwtPayload = JSON.parse(atob(existingToken.split('.')[1]));
          const userData = {
            userId: jwtPayload.userId,
            fullName: jwtPayload.fullName,
            role: jwtPayload.role,
            mustChangePassword: !!jwtPayload.mustChangePassword,
          };
          setUser(userData);
          setIsAuthenticated(true);
        } catch (e2) {
          // fallback parse failed
        }
      }
    } finally {
      setIsLoading(false);
    }
  })();
}, []);

  const handleLogin = useCallback(async (credentials) => {
    const response = await authService.login(credentials);
    const payload = response.data?.data;
    if (!payload?.accessToken) throw new Error('Login failed: no access token returned');
    setAccessToken(payload.accessToken);
    setAccessTokenState(payload.accessToken);
    const userData = payload.user || {};
    if (payload.mustChangePassword) {
      userData.mustChangePassword = true;
    }
    setUser(userData);
    setIsAuthenticated(true);
    return userData;
  }, []);

  const handleLogout = useCallback(async (callApi = true) => {
    try {
      if (callApi) {
        await authService.logout();
      }
    } catch (e) {
      // logout API call failed
    }
    setAccessToken(null);
    setAccessTokenState(null);
    setUser(null);
    setIsAuthenticated(false);
  }, []);

const handleRefreshToken = useCallback(async () => {
  try {
    const response = await authService.refresh();
    const payload = response.data.data;

    if (payload?.accessToken) {
      setAccessToken(payload.accessToken);
      setAccessTokenState(payload.accessToken);
      return payload.accessToken;
    }
  } catch {
    await handleLogout(false);
  }

  return null;
}, [handleLogout]);

const handleChangePassword = useCallback(async (data) => {
  const response = await authService.changePassword(data);
  const payload = response.data?.data;
  if (payload?.accessToken) {
    setAccessToken(payload.accessToken);
    setAccessTokenState(payload.accessToken);
  }
  setUser((prev) => prev ? { ...prev, mustChangePassword: false } : prev);
  return payload;
}, []);

const handleLogoutAll = useCallback(async () => {
  try {
    await authService.logoutAll();
  } catch (e) {
    // logout all failed
  }
  setAccessToken(null);
  setAccessTokenState(null);
  setUser(null);
  setIsAuthenticated(false);
}, []);

  const value = {
    user,
    accessToken,
    isAuthenticated,
    isLoading,
    login: handleLogin,
    logout: handleLogout,
    refreshToken: handleRefreshToken,
    changePassword: handleChangePassword,
    logoutAll: handleLogoutAll,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used within an AuthContextProvider');
  return ctx;
}

export default AuthContext;