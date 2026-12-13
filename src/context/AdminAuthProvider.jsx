import React, { useState, useEffect, useCallback } from 'react';
import adminApi, {
  decodeJwtPayload,
  getAdminToken,
  isAdminTokenExpired,
  setAdminToken,
  setOnUnauthorizedHandler,
} from '../services/adminApi';
import { AdminAuthContext } from './adminAuthState';

const SIGNED_OUT_FLAG = 'eventus_admin_signed_out';

const AdminAuthProvider = ({ children }) => {
  const [adminUser, setAdminUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isBackendOnline, setIsBackendOnline] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [authError, setAuthError] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const syncNotifications = useCallback(async () => {
    try {
      const data = await adminApi.getNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(Number(data.unreadCount ?? 0));
    } catch {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, []);

  const handleSessionInvalidated = useCallback((message = 'Your session has expired. Please sign in again.') => {
    setAdminToken('');
    setAdminUser(null);
    setNotifications([]);
    setUnreadCount(0);
    setAuthError(message);
    setShowLoginModal(true);
  }, []);

  useEffect(() => {
    setOnUnauthorizedHandler(handleSessionInvalidated);
    return () => setOnUnauthorizedHandler(null);
  }, [handleSessionInvalidated]);

  const applySettingsAppearance = useCallback(async () => {
    try {
      const s = await adminApi.getSettings();
      const settingsObj = s?.settings || s;
      if (typeof settingsObj?.appearance?.darkMode === 'boolean') {
        document.body.classList.toggle('dark-theme', settingsObj.appearance.darkMode);
        localStorage.setItem('eventus_admin_dark_mode', String(settingsObj.appearance.darkMode));
      }
    } catch {
      // Ignore settings preload error
    }
  }, []);

  const bootstrapAuth = useCallback(async () => {
    const signedOut = (() => {
      try {
        return window.sessionStorage.getItem(SIGNED_OUT_FLAG) === 'true';
      } catch {
        return false;
      }
    })();

    const token = getAdminToken();
    if (signedOut || !token) {
      if (token) setAdminToken('');
      setAdminUser(null);
      setShowLoginModal(true);
      setAuthReady(true);
      return;
    }

    if (isAdminTokenExpired(token)) {
      handleSessionInvalidated('Your session has expired. Please sign in again.');
      setAuthReady(true);
      return;
    }

    try {
      const me = await adminApi.getMe();
      const verifiedUser = me.admin || me.user || null;
      if (!verifiedUser || verifiedUser.role !== 'Admin') {
        handleSessionInvalidated('Admin credentials are required to access this portal.');
        setAuthReady(true);
        return;
      }
      setAdminUser(verifiedUser);
      setAuthError('');
      setIsBackendOnline(true);
      setShowLoginModal(false);
      await syncNotifications();
      await applySettingsAppearance();
    } catch (err) {
      setIsBackendOnline(Boolean(err?.status && err.status < 500));
      handleSessionInvalidated(
        err?.status === 401 || err?.status === 403
          ? err.message || 'Your session has expired. Please sign in again.'
          : 'Please sign in with your Admin credentials.'
      );
    } finally {
      setAuthReady(true);
    }
  }, [applySettingsAppearance, handleSessionInvalidated, syncNotifications]);

  useEffect(() => {
    bootstrapAuth();
  }, [bootstrapAuth]);

  useEffect(() => {
    if (!adminUser) return undefined;
    const token = getAdminToken();
    if (!token) {
      handleSessionInvalidated('Session token missing. Please sign in again.');
      return undefined;
    }

    const payload = decodeJwtPayload(token);
    let expiryTimer = null;
    if (payload && typeof payload.exp === 'number') {
      const msUntilExpiry = payload.exp * 1000 - Date.now();
      if (msUntilExpiry <= 0) {
        handleSessionInvalidated('Your session has expired. Please sign in again.');
        return undefined;
      }
      const boundedDelay = Math.min(msUntilExpiry + 500, 2147483647);
      expiryTimer = window.setTimeout(() => {
        handleSessionInvalidated('Your session has expired. Please sign in again.');
      }, boundedDelay);
    }

    const handleStorageChange = (e) => {
      if (e.key === 'eventus_admin_token' && !e.newValue) {
        handleSessionInvalidated('You were signed out.');
      }
    };
    window.addEventListener('storage', handleStorageChange);

    return () => {
      if (expiryTimer) window.clearTimeout(expiryTimer);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [adminUser, handleSessionInvalidated]);

  const login = useCallback(
    async (email, password, rememberMe = false) => {
      const res = await adminApi.login(email, password, rememberMe);
      if (!res.token || (res.user?.role && res.user.role !== 'Admin')) {
        setAdminToken('');
        throw new Error('Admin role account is required to access this portal');
      }
      try {
        window.sessionStorage.removeItem(SIGNED_OUT_FLAG);
      } catch {
        // Ignore
      }
      setAuthError('');
      setAdminUser(res.user);
      setIsBackendOnline(true);
      setShowLoginModal(false);
      await syncNotifications();
      await applySettingsAppearance();
      return res;
    },
    [applySettingsAppearance, syncNotifications]
  );

  const logout = useCallback(async () => {
    try {
      await adminApi.logout();
    } catch {
      setAdminToken('');
    }
    try {
      window.sessionStorage.setItem(SIGNED_OUT_FLAG, 'true');
    } catch {
      // Ignore
    }
    setAuthError('');
    setAdminUser(null);
    setNotifications([]);
    setUnreadCount(0);
    setShowLoginModal(true);
  }, []);

  const markNotificationRead = useCallback(async (id) => {
    try {
      const res = await adminApi.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (String(n._id || n.id) === String(id) ? { ...n, unread: false } : n)));
      if (typeof res.unreadCount === 'number') setUnreadCount(res.unreadCount);
    } catch {
      setNotifications((prev) => prev.map((n) => (String(n._id || n.id) === String(id) ? { ...n, unread: false } : n)));
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    try {
      await adminApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
      setUnreadCount(0);
    } catch {
      setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
      setUnreadCount(0);
    }
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        adminUser,
        authReady,
        isAuthenticated: Boolean(adminUser),
        isBackendOnline,
        showLoginModal,
        setShowLoginModal,
        authError,
        setAuthError,
        login,
        logout,
        notifications,
        unreadCount,
        refreshNotifications: syncNotifications,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export default AdminAuthProvider;
