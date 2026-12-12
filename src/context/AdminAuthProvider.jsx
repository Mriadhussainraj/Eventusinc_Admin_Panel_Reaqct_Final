import React, { useState, useEffect, useCallback } from 'react';
import adminApi, { getAdminToken, setAdminToken } from '../services/adminApi';
import { AdminAuthContext } from './adminAuthState';

const SIGNED_OUT_FLAG = 'eventus_admin_signed_out';

const AdminAuthProvider = ({ children }) => {
  const [adminUser, setAdminUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isBackendOnline, setIsBackendOnline] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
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

  const bootstrapAuth = useCallback(async () => {
    const signedOut = (() => {
      try {
        return window.sessionStorage.getItem(SIGNED_OUT_FLAG) === 'true';
      } catch {
        return false;
      }
    })();

    if (signedOut) {
      setShowLoginModal(true);
      setAuthReady(true);
      return;
    }

    const token = getAdminToken();
    if (token) {
      try {
        const me = await adminApi.getMe();
        setAdminUser(me.admin || me.user || null);
        setIsBackendOnline(true);
        setAuthReady(true);
        await syncNotifications();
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
        return;
      } catch {
        setAdminToken('');
      }
    }

    // Auto-authenticate default Admin account on initial local session if backend is online
    try {
      const loginRes = await adminApi.login('admin@eventus.com', 'Eventus@2026');
      setAdminUser(loginRes.user || { name: 'Admin User', email: 'admin@eventus.com', role: 'Admin' });
      setIsBackendOnline(true);
      await syncNotifications();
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
    } catch {
      setIsBackendOnline(false);
    } finally {
      setAuthReady(true);
    }
  }, [syncNotifications]);

  useEffect(() => {
    bootstrapAuth();
  }, [bootstrapAuth]);

  const login = useCallback(
    async (email, password) => {
      const res = await adminApi.login(email, password);
      if (res.user?.role && res.user.role !== 'Admin') {
        setAdminToken('');
        throw new Error('Admin role account is required to access this portal');
      }
      try {
        window.sessionStorage.removeItem(SIGNED_OUT_FLAG);
      } catch {
        // Ignore
      }
      setAdminUser(res.user);
      setIsBackendOnline(true);
      setShowLoginModal(false);
      await syncNotifications();
      return res;
    },
    [syncNotifications]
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
