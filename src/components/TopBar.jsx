import React, { useState, useRef, useEffect } from 'react';
import { Bell, ChevronDown, Check, LogOut, Settings as SettingsIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../context/adminAuthState';
import './TopBar.css';

const TopBar = () => {
  const navigate = useNavigate();
  const {
    adminUser,
    notifications,
    unreadCount,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
    setShowLoginModal,
  } = useAdminAuth();

  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const actionsRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target)) {
        setShowNotifMenu(false);
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const initials = (adminUser?.name || 'Admin')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 1);

  return (
    <header className="topbar">
      <div className="header-info">
        <h1 className="header-title">Admin Portal</h1>
        <p className="header-subtitle">Manage system operations</p>
      </div>

      <div className="user-actions" ref={actionsRef} style={{ position: 'relative' }}>
        <button
          className="action-btn"
          title="Notifications"
          onClick={() => {
            const next = !showNotifMenu;
            setShowNotifMenu(next);
            setShowProfileMenu(false);
            if (next) refreshNotifications();
          }}
        >
          <Bell size={20} />
          {unreadCount > 0 && <span className="badge red">{unreadCount}</span>}
        </button>

        {showNotifMenu && (
          <div className="admin-popover" style={{ width: '340px', right: '48px' }}>
            <div style={{ padding: '0.85rem 1rem', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.92rem', color: '#0F172A' }}>
                Notifications ({unreadCount})
              </strong>
              {unreadCount > 0 && (
                <button
                  onClick={markAllNotificationsRead}
                  style={{ background: 'none', border: 'none', color: '#C5973E', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <Check size={14} /> Mark all read
                </button>
              )}
            </div>
            <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
              {notifications.length === 0 ? (
                <div style={{ padding: '1.25rem', textAlign: 'center', color: '#64748B', fontSize: '0.85rem' }}>
                  No notifications
                </div>
              ) : (
                notifications.map((n) => {
                  const id = n._id || n.id;
                  return (
                    <div
                      key={id}
                      onClick={() => markNotificationRead(id)}
                      style={{
                        padding: '0.8rem 1rem',
                        borderBottom: '1px solid #F1F5F9',
                        backgroundColor: n.unread ? '#FFFBEB' : '#FFFFFF',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 700, color: '#0F172A' }}>
                        <span>{n.title}</span>
                        <span style={{ fontSize: '0.72rem', fontWeight: 500, color: '#94A3B8' }}>{n.timeLabel}</span>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: '#475569', marginTop: '0.2rem' }}>{n.message}</p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        <div
          className="user-profile"
          onClick={() => {
            setShowProfileMenu((prev) => !prev);
            setShowNotifMenu(false);
          }}
        >
          <div className="avatar-circle">{initials}</div>
          <ChevronDown size={14} className="text-light" />
        </div>

        {showProfileMenu && (
          <div className="admin-popover" style={{ width: '220px', right: 0 }}>
            <div style={{ padding: '0.85rem 1rem', borderBottom: '1px solid #E2E8F0' }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0F172A' }}>
                {adminUser?.name || 'Admin User'}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                {adminUser?.email || 'admin@eventus.com'}
              </div>
            </div>
            <button
              onClick={() => {
                setShowProfileMenu(false);
                navigate('/settings');
              }}
              style={{ width: '100%', padding: '0.7rem 1rem', background: 'none', border: 'none', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.86rem', color: '#334155' }}
            >
              <SettingsIcon size={15} /> System Settings
            </button>
            {adminUser ? (
              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  logout();
                }}
                style={{ width: '100%', padding: '0.7rem 1rem', background: 'none', border: 'none', borderTop: '1px solid #F1F5F9', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.86rem', color: '#EF4444' }}
              >
                <LogOut size={15} /> Sign Out
              </button>
            ) : (
              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  setShowLoginModal(true);
                }}
                style={{ width: '100%', padding: '0.7rem 1rem', background: 'none', border: 'none', borderTop: '1px solid #F1F5F9', textAlign: 'left', cursor: 'pointer', fontSize: '0.86rem', color: '#C5973E', fontWeight: 600 }}
              >
                Sign In to Live Backend
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default TopBar;
