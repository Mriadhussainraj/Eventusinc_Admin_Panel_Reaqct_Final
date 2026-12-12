import React, { useState, useRef, useEffect } from 'react';
import { Bell, ChevronDown, Check, LogOut, Settings as SettingsIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../context/adminAuthState';
import './TopBar.css';

const TopBar = ({ onMenuClick = () => {} }) => {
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
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onMenuClick}
          aria-label="Toggle navigation menu"
        >
          <span className="hamburger-lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>
        <div className="header-info">
          <h1 className="header-title">Admin Portal</h1>
          <p className="header-subtitle">Manage system operations</p>
        </div>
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
          <div className="admin-popover notif-popover">
            <div className="popover-header popover-header-flex">
              <strong className="popover-title">
                Notifications ({unreadCount})
              </strong>
              {unreadCount > 0 && (
                <button
                  onClick={markAllNotificationsRead}
                  className="popover-action-link"
                >
                  <Check size={14} /> Mark all read
                </button>
              )}
            </div>
            <div className="popover-scroll-list">
              {notifications.length === 0 ? (
                <div className="popover-empty">
                  No notifications
                </div>
              ) : (
                notifications.map((n) => {
                  const id = n._id || n.id;
                  return (
                    <div
                      key={id}
                      onClick={() => markNotificationRead(id)}
                      className={`notif-item ${n.unread ? 'unread' : ''}`}
                    >
                      <div className="notif-item-top">
                        <span>{n.title}</span>
                        <span className="notif-item-time">{n.timeLabel}</span>
                      </div>
                      <p className="notif-item-msg">{n.message}</p>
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
          <div className="admin-popover profile-popover">
            <div className="popover-header">
              <div className="popover-title">
                {adminUser?.name || 'Admin User'}
              </div>
              <div className="popover-subtitle">
                {adminUser?.email || 'admin@eventus.com'}
              </div>
            </div>
            <button
              onClick={() => {
                setShowProfileMenu(false);
                navigate('/settings');
              }}
              className="profile-menu-btn"
            >
              <SettingsIcon size={15} /> System Settings
            </button>
            {adminUser ? (
              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  logout();
                }}
                className="profile-menu-btn danger with-divider"
              >
                <LogOut size={15} /> Sign Out
              </button>
            ) : (
              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  setShowLoginModal(true);
                }}
                className="profile-menu-btn primary with-divider"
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
